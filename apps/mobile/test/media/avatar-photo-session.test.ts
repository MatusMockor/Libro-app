import { describe, expect, it } from '@jest/globals';
import { issuedSession, json, noContent } from '../support/fake-api';
import { fakePhotoLibrary } from '../support/fake-photo-library';
import { sessionApp, type SessionApp } from '../support/test-app';

const CREDENTIALS = { email: 'reader@example.com', password: 'correct horse battery' };
const MEDIA_ID = 'f0e1d2c3-b4a5-4968-8776-655443322110';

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

async function waitFor(condition: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 50 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  expect(condition()).toBe(true);
}
