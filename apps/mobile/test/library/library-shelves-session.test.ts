import { describe, expect, it } from '@jest/globals';
import { issuedSession, json, noContent } from '../support/fake-api';
import { heldResponse } from '../support/held-response';
import { page, WORK_ID } from '../profile/profile-fixtures';
import { sessionApp, type SessionApp } from '../support/test-app';

const CREDENTIALS = { email: 'reader@example.com', password: 'correct horse battery' };
const WANT_TO_READ = `/v1/me/library/want-to-read/${WORK_ID}`;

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
    .on('GET', '/v1/me/library', () => json(200, page([])));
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

describe('library shelves across sessions', () => {
  it('reads the shelf without waiting for a change of the previous account', async () => {
    const app = await signedInApp();
    const adding = heldResponse();
    app.api.on('PUT', WANT_TO_READ, adding.responder);

    const added = app.services.library.wantToRead(WORK_ID);
    await waitFor(() => app.api.requestsTo('PUT', WANT_TO_READ).length === 1);
    await switchAccount(app);
    const shelf = await app.services.library.shelf('want_to_read', undefined);

    expect(shelf.ok).toBe(true);
    expect(app.api.requestsTo('GET', '/v1/me/library')).toHaveLength(1);
    adding.release(noContent());
    await added;
  });

  it('does not read the shelf for the next account after waiting for a change', async () => {
    const app = await signedInApp();
    const adding = heldResponse();
    app.api.on('PUT', WANT_TO_READ, adding.responder);

    const added = app.services.library.wantToRead(WORK_ID);
    const reading = app.services.library.shelf('want_to_read', undefined);
    await waitFor(() => app.api.requestsTo('PUT', WANT_TO_READ).length === 1);
    await switchAccount(app);
    adding.release(noContent());
    await added;

    expect(await reading).toEqual({
      ok: false,
      problem: expect.objectContaining({ code: 'session_changed' }),
    });
    expect(app.api.requestsTo('GET', '/v1/me/library')).toHaveLength(0);
  });

  it('never reads the shelf once another account signed in while the request was prepared', async () => {
    const app = await signedInApp();

    const reading = app.services.library.shelf('want_to_read', undefined);
    await Promise.resolve();
    await switchAccount(app);

    expect(await reading).toEqual({
      ok: false,
      problem: expect.objectContaining({ status: 409, code: 'session_changed' }),
    });
    expect(app.api.requestsTo('GET', '/v1/me/library')).toHaveLength(0);
  });

  it('never adds a book once another account signed in while the request was prepared', async () => {
    const app = await signedInApp();
    app.api.on('PUT', WANT_TO_READ, () => noContent());

    const adding = app.services.library.wantToRead(WORK_ID);
    await switchAccount(app);

    expect(await adding).toEqual({
      ok: false,
      problem: expect.objectContaining({ code: 'session_changed' }),
    });
    expect(app.api.requestsTo('PUT', WANT_TO_READ)).toHaveLength(0);
  });

  it('never removes a book once the reader signed out while the request was prepared', async () => {
    const app = await signedInApp();
    app.api.on('DELETE', WANT_TO_READ, () => noContent());

    const removing = app.services.library.removeFromWantToRead(WORK_ID);
    await app.services.session.signOut();

    expect(await removing).toEqual({
      ok: false,
      problem: expect.objectContaining({ code: 'session_changed' }),
    });
    expect(app.api.requestsTo('DELETE', WANT_TO_READ)).toHaveLength(0);
  });

  it('reads the shelf after a change of the same account that was sent', async () => {
    const app = await signedInApp();
    const adding = heldResponse();
    app.api.on('PUT', WANT_TO_READ, adding.responder);

    const added = app.services.library.wantToRead(WORK_ID);
    const reading = app.services.library.shelf('want_to_read', undefined);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(app.api.requestsTo('GET', '/v1/me/library')).toHaveLength(0);
    adding.release(noContent());

    expect((await added).ok).toBe(true);
    expect((await reading).ok).toBe(true);
    expect(app.api.requestsTo('GET', '/v1/me/library')).toHaveLength(1);
  });
});
