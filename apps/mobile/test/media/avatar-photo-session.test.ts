import { describe, expect, it } from '@jest/globals';
import { bodyOf, issuedSession, json, noContent, problem } from '../support/fake-api';
import { heldResponse } from '../support/held-response';
import { fakeFileSystem } from '../support/fake-file-system';
import { fakePhotoLibrary } from '../support/fake-photo-library';
import { ownProfile } from '../profile/profile-fixtures';
import { sessionApp, type SessionApp } from '../support/test-app';

const CREDENTIALS = { email: 'reader@example.com', password: 'correct horse battery' };
const MEDIA_ID = 'f0e1d2c3-b4a5-4968-8776-655443322110';
const OTHER_MEDIA_ID = 'a9b8c7d6-e5f4-4a3b-9c2d-1e0f9a8b7c6d';

async function signedInApp(): Promise<SessionApp> {
  const app = sessionApp();
  app.api
    .on(
      'POST',
      '/v1/auth/login',
      () => issuedSession({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
      () => issuedSession({ accessToken: 'access-2', refreshToken: 'refresh-2' }),
    )
    .on('POST', '/v1/auth/logout', () => noContent());
  await app.services.session.restore();
  await app.services.emailAuth.signIn(CREDENTIALS);

  return app;
}

describe('avatar photo across sessions', () => {
  it('uploads nothing when another account signed in while the gallery was open', async () => {
    const app = await signedInApp();
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };
    fakePhotoLibrary.holdNext = true;

    const choosing = app.services.profile.avatar.choosePhoto();
    await app.services.session.signOut();
    await app.services.emailAuth.signIn(CREDENTIALS);
    fakePhotoLibrary.releaseHeld();

    expect(await choosing).toEqual({
      ok: false,
      problem: expect.objectContaining({ code: 'session_changed' }),
    });
    expect(app.api.requestsTo('POST', '/v1/media')).toHaveLength(0);
  });

  it('does not set a photo uploaded by the previous account', async () => {
    const app = await signedInApp();
    let finishUpload: (response: Response) => void = () => undefined;
    app.api.on('POST', '/v1/media', () => new Promise((resolve) => (finishUpload = resolve)));
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };

    const choosing = app.services.profile.avatar.choosePhoto();
    await waitFor(() => app.api.requestsTo('POST', '/v1/media').length === 1);
    await app.services.session.signOut();
    await app.services.emailAuth.signIn(CREDENTIALS);
    finishUpload(json(201, { id: MEDIA_ID }));

    expect(await choosing).toEqual({
      ok: false,
      problem: expect.objectContaining({ code: 'session_changed' }),
    });
    expect(app.api.requestsTo('PATCH', '/v1/me/profile')).toHaveLength(0);
    expect(app.services.profile.avatar.hasUnappliedPhoto()).toBe(false);
  });
});

describe('avatar requests bound to the session they started in', () => {
  it('never sends a preset once another account signed in while the request was prepared', async () => {
    const app = await signedInApp();
    app.api.on('PATCH', '/v1/me/profile', () =>
      json(200, ownProfile({ avatarPreset: 'avatar_02' })),
    );

    const choosing = app.services.profile.avatar.choosePreset('avatar_02');
    await Promise.resolve();
    await app.services.session.signOut();
    await app.services.emailAuth.signIn(CREDENTIALS);

    expect(await choosing).toEqual({
      ok: false,
      problem: expect.objectContaining({ status: 409, code: 'session_changed' }),
    });
    expect(app.api.requestsTo('PATCH', '/v1/me/profile')).toHaveLength(0);
  });

  it('never sends a removal once the reader signed out while the request was prepared', async () => {
    const app = await signedInApp();
    app.api.on('PATCH', '/v1/me/profile', () => json(200, ownProfile()));

    const removing = app.services.profile.avatar.remove();
    await Promise.resolve();
    await app.services.session.signOut();

    expect(await removing).toEqual({
      ok: false,
      problem: expect.objectContaining({ status: 409, code: 'session_changed' }),
    });
    expect(app.api.requestsTo('PATCH', '/v1/me/profile')).toHaveLength(0);
  });

  it('never sends a photo retry once another account signed in after it was checked', async () => {
    const app = await signedInApp();
    app.api.on('POST', '/v1/media', () => json(201, { id: MEDIA_ID }));
    app.api.on(
      'PATCH',
      '/v1/me/profile',
      () => problem(503, 'service_unavailable'),
      () => json(200, ownProfile()),
    );
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };
    await app.services.profile.avatar.choosePhoto();
    expect(app.services.profile.avatar.hasUnappliedPhoto()).toBe(true);

    const retrying = app.services.profile.avatar.retryPhoto();
    await Promise.resolve();
    await app.services.session.signOut();
    await app.services.emailAuth.signIn(CREDENTIALS);

    expect(await retrying).toEqual({
      ok: false,
      problem: expect.objectContaining({ status: 409, code: 'session_changed' }),
    });
    expect(app.api.requestsTo('PATCH', '/v1/me/profile')).toHaveLength(1);
    expect(app.services.profile.avatar.hasUnappliedPhoto()).toBe(false);
  });

  it('never uploads a photo once another account signed in while the upload was prepared', async () => {
    const app = await signedInApp();
    app.api.on('POST', '/v1/media', () => json(201, { id: MEDIA_ID }));
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };
    let ending: Promise<unknown> = Promise.resolve();
    fakeFileSystem.onOpen = () => {
      fakeFileSystem.onOpen = undefined;
      ending = app.services.session.signOut();
    };

    const choosing = app.services.profile.avatar.choosePhoto();
    await waitFor(() => fakeFileSystem.onOpen === undefined);
    await ending;
    await app.services.emailAuth.signIn(CREDENTIALS);

    expect(await choosing).toEqual({
      ok: false,
      problem: expect.objectContaining({ status: 409, code: 'session_changed' }),
    });
    expect(app.api.requestsTo('POST', '/v1/media')).toHaveLength(0);
    expect(app.api.requestsTo('PATCH', '/v1/me/profile')).toHaveLength(0);
  });
});

describe('avatar changes outliving the avatar screen', () => {
  it('keeps the photo waiting for a retry when an upload of the previous account finishes', async () => {
    const app = await signedInApp();
    const staleUpload = heldResponse();
    app.api.on('POST', '/v1/media', staleUpload.responder, () => json(201, { id: MEDIA_ID }));
    app.api.on('PATCH', '/v1/me/profile', () => problem(503, 'service_unavailable'));
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };

    const stale = app.services.profile.avatar.choosePhoto();
    await waitFor(() => app.api.requestsTo('POST', '/v1/media').length === 1);
    await app.services.session.signOut();
    await app.services.emailAuth.signIn(CREDENTIALS);
    await app.services.profile.avatar.choosePhoto();
    staleUpload.release(json(201, { id: OTHER_MEDIA_ID }));

    expect(await stale).toEqual({
      ok: false,
      problem: expect.objectContaining({ code: 'session_changed' }),
    });
    expect(app.services.profile.avatar.hasUnappliedPhoto()).toBe(true);
  });

  it('does not set a photo whose upload finished after a preset was chosen', async () => {
    const app = await signedInApp();
    const upload = heldResponse();
    app.api.on('POST', '/v1/media', upload.responder);
    app.api.on('PATCH', '/v1/me/profile', () =>
      json(200, ownProfile({ avatarPreset: 'avatar_02' })),
    );
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };

    const choosing = app.services.profile.avatar.choosePhoto();
    await waitFor(() => app.api.requestsTo('POST', '/v1/media').length === 1);
    expect((await app.services.profile.avatar.choosePreset('avatar_02')).ok).toBe(true);
    upload.release(json(201, { id: MEDIA_ID }));

    expect(await choosing).toEqual({ ok: true, value: undefined });
    const saves = app.api.requestsTo('PATCH', '/v1/me/profile');
    expect(saves).toHaveLength(1);
    expect(await bodyOf(saves[0])).toEqual({ avatarPreset: 'avatar_02' });
    expect(app.services.profile.avatar.hasUnappliedPhoto()).toBe(false);
  });

  it('keeps a photo a newer retry kept when an earlier preset succeeds', async () => {
    const app = await signedInApp();
    const preset = heldResponse();
    app.api.on('POST', '/v1/media', () => json(201, { id: MEDIA_ID }));
    app.api.on(
      'PATCH',
      '/v1/me/profile',
      () => problem(503, 'service_unavailable'),
      preset.responder,
      () => problem(503, 'service_unavailable'),
    );
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };

    await app.services.profile.avatar.choosePhoto();
    const choosingPreset = app.services.profile.avatar.choosePreset('avatar_02');
    const retrying = app.services.profile.avatar.retryPhoto();
    preset.release(json(200, ownProfile({ avatarPreset: 'avatar_02' })));

    expect((await choosingPreset).ok).toBe(true);
    expect((await retrying).ok).toBe(false);
    expect(app.services.profile.avatar.hasUnappliedPhoto()).toBe(true);
  });

  it('sends a preset only after the photo save still running has answered', async () => {
    const app = await signedInApp();
    const photoSave = heldResponse();
    app.api.on('POST', '/v1/media', () => json(201, { id: MEDIA_ID }));
    app.api.on('PATCH', '/v1/me/profile', photoSave.responder, () =>
      json(200, ownProfile({ avatarPreset: 'avatar_02' })),
    );
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };

    const choosing = app.services.profile.avatar.choosePhoto();
    await waitFor(() => app.api.requestsTo('PATCH', '/v1/me/profile').length === 1);
    const choosingPreset = app.services.profile.avatar.choosePreset('avatar_02');
    await settle();
    expect(app.api.requestsTo('PATCH', '/v1/me/profile')).toHaveLength(1);
    photoSave.release(json(200, ownProfile()));

    expect((await choosing).ok).toBe(true);
    expect((await choosingPreset).ok).toBe(true);
    const saves = app.api.requestsTo('PATCH', '/v1/me/profile');
    expect(saves).toHaveLength(2);
    expect(await bodyOf(saves[1])).toEqual({ avatarPreset: 'avatar_02' });
  });

  it('does not set a photo whose retry waited behind a preset and a newer removal', async () => {
    const app = await signedInApp();
    const preset = heldResponse();
    app.api.on('POST', '/v1/media', () => json(201, { id: MEDIA_ID }));
    app.api.on(
      'PATCH',
      '/v1/me/profile',
      () => problem(503, 'service_unavailable'),
      preset.responder,
      () => json(200, ownProfile()),
    );
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };

    await app.services.profile.avatar.choosePhoto();
    const choosingPreset = app.services.profile.avatar.choosePreset('avatar_02');
    const retrying = app.services.profile.avatar.retryPhoto();
    const removing = app.services.profile.avatar.remove();
    preset.release(json(200, ownProfile({ avatarPreset: 'avatar_02' })));

    expect((await choosingPreset).ok).toBe(true);
    expect(await retrying).toEqual({ ok: true, value: undefined });
    expect((await removing).ok).toBe(true);
    const saves = app.api.requestsTo('PATCH', '/v1/me/profile');
    expect(saves).toHaveLength(3);
    expect(await bodyOf(saves[2])).toEqual({ avatarMediaId: null, avatarPreset: null });
  });

  it('does not send a preset that waited for a save of the previous account', async () => {
    const app = await signedInApp();
    const photoSave = heldResponse();
    app.api.on('POST', '/v1/media', () => json(201, { id: MEDIA_ID }));
    app.api.on('PATCH', '/v1/me/profile', photoSave.responder);
    fakePhotoLibrary.next = { uri: 'file:///photos/me.jpg' };

    const choosing = app.services.profile.avatar.choosePhoto();
    await waitFor(() => app.api.requestsTo('PATCH', '/v1/me/profile').length === 1);
    const choosingPreset = app.services.profile.avatar.choosePreset('avatar_02');
    await app.services.session.signOut();
    await app.services.emailAuth.signIn(CREDENTIALS);
    photoSave.release(json(200, ownProfile()));

    await choosing;
    expect(await choosingPreset).toEqual({
      ok: false,
      problem: expect.objectContaining({ code: 'session_changed' }),
    });
    expect(app.api.requestsTo('PATCH', '/v1/me/profile')).toHaveLength(1);
  });
});

async function settle(): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

async function waitFor(condition: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 50 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  expect(condition()).toBe(true);
}
