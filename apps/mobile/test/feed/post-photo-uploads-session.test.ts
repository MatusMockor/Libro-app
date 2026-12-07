import { describe, expect, it } from '@jest/globals';
import { issuedSession, json, noContent, problem } from '../support/fake-api';
import { heldResponse } from '../support/held-response';
import { sessionApp, type SessionApp } from '../support/test-app';

const CREDENTIALS = { email: 'reader@example.com', password: 'correct horse battery' };
const MEDIA_ID = 'f0e1d2c3-b4a5-4968-8776-655443322110';
const PHOTO = { uri: 'file:///cache/ImagePicker/photo-1.jpeg', mimeType: 'image/jpeg' };

async function signedInApp(): Promise<SessionApp> {
  const app = sessionApp();
  app.api
    .on(
      'POST',
      '/v1/auth/login',
      () => issuedSession({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
      () => issuedSession({ accessToken: 'access-2', refreshToken: 'refresh-2' }),
    )
    .on('POST', '/v1/auth/logout', () => noContent())
    .on('DELETE', `/v1/media/${MEDIA_ID}`, () => noContent());
  await app.services.session.restore();
  await app.services.emailAuth.signIn(CREDENTIALS);

  return app;
}

async function switchAccount(app: SessionApp): Promise<void> {
  await app.services.session.signOut();
  await app.services.emailAuth.signIn(CREDENTIALS);
}

async function waitFor(condition: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 50 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  expect(condition()).toBe(true);
}

const NEW_POST = { text: 'Krásna kapitola', place: '', workId: undefined, photoIds: [] };

async function signInAgain(app: SessionApp, ending: Promise<unknown>): Promise<void> {
  await ending;
  await app.services.emailAuth.signIn(CREDENTIALS);
}

describe('post photo uploads across sessions', () => {
  it('never sends an upload once the session changed while the request was being prepared', async () => {
    const app = await signedInApp();
    app.api.on('POST', '/v1/media', () => json(201, { id: MEDIA_ID }));
    const scope = app.services.home.photoUploads.begin();

    const uploading = scope.upload(PHOTO);
    await signInAgain(app, app.services.session.signOut());

    expect(await uploading).toEqual({
      ok: false,
      problem: expect.objectContaining({ code: 'session_changed' }),
    });
    expect(app.api.requestsTo('POST', '/v1/media')).toHaveLength(0);
  });

  it('never sends a post once the session changed while the request was being prepared', async () => {
    const app = await signedInApp();
    app.api.on('POST', '/v1/posts', () => json(201, {}));
    const scope = app.services.home.photoUploads.begin();

    const posting = scope.createPost(NEW_POST);
    await signInAgain(app, app.services.session.signOut());

    expect(await posting).toEqual({
      ok: false,
      problem: expect.objectContaining({ code: 'session_changed' }),
    });
    expect(app.api.requestsTo('POST', '/v1/posts')).toHaveLength(0);
  });

  it('never deletes a photo once the session changed while the request was being prepared', async () => {
    const app = await signedInApp();
    app.api.on('POST', '/v1/media', () => json(201, { id: MEDIA_ID }));
    const scope = app.services.home.photoUploads.begin();
    expect((await scope.upload(PHOTO)).ok).toBe(true);

    scope.discard(MEDIA_ID);
    await signInAgain(app, app.services.session.signOut());
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(app.api.requestsTo('DELETE', `/v1/media/${MEDIA_ID}`)).toHaveLength(0);
  });

  it('never replays a rejected post when another account signed in while the token was renewed', async () => {
    const app = await signedInApp();
    const refresh = heldResponse();
    app.api
      .on('POST', '/v1/auth/refresh', refresh.responder)
      .on('POST', '/v1/posts', () => problem(401, 'invalid_access_token'));
    const scope = app.services.home.photoUploads.begin();

    const posting = scope.createPost(NEW_POST);
    await waitFor(() => app.api.requestsTo('POST', '/v1/auth/refresh').length === 1);
    await switchAccount(app);
    refresh.release(
      issuedSession({ accessToken: 'access-renewed', refreshToken: 'refresh-renewed' }),
    );

    expect(await posting).toEqual({
      ok: false,
      problem: expect.objectContaining({ status: 409, code: 'session_changed' }),
    });
    expect(app.api.requestsTo('POST', '/v1/posts')).toHaveLength(1);
  });

  it('never sends a post of a scope begun before another account signed in', async () => {
    const app = await signedInApp();
    app.api.on('POST', '/v1/posts', () => json(201, {}));
    const scope = app.services.home.photoUploads.begin();
    await switchAccount(app);

    expect(await scope.createPost(NEW_POST)).toEqual({
      ok: false,
      problem: expect.objectContaining({ code: 'session_changed' }),
    });
    expect(app.api.requestsTo('POST', '/v1/posts')).toHaveLength(0);
  });

  it('uploads nothing once another account signed in', async () => {
    const app = await signedInApp();
    const scope = app.services.home.photoUploads.begin();
    await switchAccount(app);

    expect(await scope.upload(PHOTO)).toEqual({
      ok: false,
      problem: expect.objectContaining({ code: 'session_changed' }),
    });
    expect(scope.isCurrent()).toBe(false);
    expect(app.api.requestsTo('POST', '/v1/media')).toHaveLength(0);
  });

  it('answers session_changed for an upload that finished under another account', async () => {
    const app = await signedInApp();
    const upload = heldResponse();
    app.api.on('POST', '/v1/media', upload.responder);
    const scope = app.services.home.photoUploads.begin();

    const uploading = scope.upload(PHOTO);
    await waitFor(() => app.api.requestsTo('POST', '/v1/media').length === 1);
    await switchAccount(app);
    upload.release(json(201, { id: MEDIA_ID }));

    expect(await uploading).toEqual({
      ok: false,
      problem: expect.objectContaining({ code: 'session_changed' }),
    });
  });

  it('never deletes a photo of the previous account under the new one', async () => {
    const app = await signedInApp();
    app.api.on('POST', '/v1/media', () => json(201, { id: MEDIA_ID }));
    const scope = app.services.home.photoUploads.begin();
    expect((await scope.upload(PHOTO)).ok).toBe(true);
    await switchAccount(app);

    scope.discard(MEDIA_ID);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(app.api.requestsTo('DELETE', `/v1/media/${MEDIA_ID}`)).toHaveLength(0);
  });

  it('deletes a photo while the account that uploaded it is still signed in', async () => {
    const app = await signedInApp();
    app.api.on('POST', '/v1/media', () => json(201, { id: MEDIA_ID }));
    const scope = app.services.home.photoUploads.begin();
    expect((await scope.upload(PHOTO)).ok).toBe(true);

    scope.discard(MEDIA_ID);

    await waitFor(() => app.api.requestsTo('DELETE', `/v1/media/${MEDIA_ID}`).length === 1);
  });
});
