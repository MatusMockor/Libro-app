import { describe, expect, it } from '@jest/globals';
import { problemOf } from '../../src/api';
import { REFRESH_AHEAD_MS } from '../../src/auth/session-manager';
import {
  bearerOf,
  bodyOf,
  issuedSession,
  json,
  networkFailure,
  noContent,
  problem,
  type Responder,
} from '../support/fake-api';
import { InMemorySecureStore } from '../support/in-memory-secure-store';
import { sessionApp, type SessionApp } from '../support/test-app';

const ME = { id: '0b7e7f5c-4a8e-4c43-9a51-2f1c0f3f4a10', email: 'reader@example.com' };

const CREDENTIALS = { email: 'reader@example.com', password: 'correct horse battery' };

function acceptingOnly(accessToken: string): Responder {
  return (request) => {
    if (bearerOf(request) !== `Bearer ${accessToken}`) {
      return problem(401, 'invalid_access_token');
    }

    return json(200, ME);
  };
}

function refreshingTo(accessToken: string, refreshToken: string): Responder {
  return () => issuedSession({ accessToken, refreshToken, expiresIn: 900 });
}

async function signedInApp(secureStore = new InMemorySecureStore()): Promise<SessionApp> {
  const app = sessionApp(secureStore);
  app.api
    .on('POST', '/v1/auth/login', () =>
      issuedSession({ accessToken: 'access-1', refreshToken: 'refresh-1', expiresIn: 900 }),
    )
    .on('POST', '/v1/auth/logout', () => noContent());
  await app.services.session.restore();
  await app.services.emailAuth.signIn(CREDENTIALS);

  return app;
}

interface HeldResponse {
  readonly responder: Responder;
  answer(response: Response): void;
}

function heldResponse(): HeldResponse {
  let answer: (response: Response) => void = () => undefined;

  return {
    responder: () => new Promise((resolve) => (answer = resolve)),
    answer: (response) => {
      answer(response);
    },
  };
}

function signInAs(app: SessionApp, refreshToken: string): Promise<unknown> {
  app.api.on('POST', '/v1/auth/login', () =>
    issuedSession({ accessToken: `access-of-${refreshToken}`, refreshToken }),
  );

  return app.services.emailAuth.signIn(CREDENTIALS);
}

function failStorage(secureStore: InMemorySecureStore, failing: boolean): void {
  secureStore.failWrites = failing;
  secureStore.failDeletes = failing;
}

function nextTick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('session manager', () => {
  it('restores a stored session', async () => {
    const app = sessionApp();
    await app.tokens.save({
      accessToken: 'stored-access',
      refreshToken: 'stored-refresh',
      accessTokenExpiresAt: app.clock.now() + 900_000,
    });
    app.api.on('GET', '/v1/me', acceptingOnly('stored-access'));

    await app.services.session.restore();

    expect(app.services.session.status.get()).toBe('signedIn');
    expect((await app.services.api.GET('/v1/me')).data).toEqual(ME);
  });

  it('restores a signed-out state without stored tokens', async () => {
    const app = sessionApp();

    await app.services.session.restore();

    expect(app.services.session.status.get()).toBe('signedOut');
  });

  it('stores both tokens with the access token expiry after a sign-in', async () => {
    const app = await signedInApp();

    expect(app.services.session.status.get()).toBe('signedIn');
    expect(await app.tokens.read()).toEqual({
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      accessTokenExpiresAt: app.clock.now() + 900_000,
    });
  });

  it('uses the access token while it is far from expiry', async () => {
    const app = await signedInApp();
    app.api.on('GET', '/v1/me', () => json(200, ME));
    app.clock.advance(900_000 - REFRESH_AHEAD_MS - 1);

    const { data } = await app.services.api.GET('/v1/me');

    expect(data).toEqual(ME);
    expect(app.api.requestsTo('POST', '/v1/auth/refresh')).toHaveLength(0);
    expect(bearerOf(app.api.requestsTo('GET', '/v1/me')[0])).toBe('Bearer access-1');
  });

  it('refreshes the access token shortly before it expires', async () => {
    const app = await signedInApp();
    app.api
      .on('POST', '/v1/auth/refresh', refreshingTo('access-2', 'refresh-2'))
      .on('GET', '/v1/me', acceptingOnly('access-2'));
    app.clock.advance(900_000 - REFRESH_AHEAD_MS);

    const { data } = await app.services.api.GET('/v1/me');

    expect(data).toEqual(ME);
    expect(app.api.paths().slice(1)).toEqual(['POST /v1/auth/refresh', 'GET /v1/me']);
    expect(await bodyOf(app.api.requestsTo('POST', '/v1/auth/refresh')[0])).toEqual({
      refreshToken: 'refresh-1',
    });
    expect(await app.tokens.read()).toEqual({
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
      accessTokenExpiresAt: app.clock.now() + 900_000,
    });
  });

  it('refreshes once when concurrent requests find the token expiring', async () => {
    const app = await signedInApp();
    app.api
      .on('POST', '/v1/auth/refresh', refreshingTo('access-2', 'refresh-2'))
      .on('GET', '/v1/me', acceptingOnly('access-2'));
    app.clock.advance(900_000);

    const results = await Promise.all([
      app.services.api.GET('/v1/me'),
      app.services.api.GET('/v1/me'),
      app.services.api.GET('/v1/me'),
    ]);

    expect(results.map((result) => result.data)).toEqual([ME, ME, ME]);
    expect(app.api.requestsTo('POST', '/v1/auth/refresh')).toHaveLength(1);
  });

  it('refreshes after invalid_access_token and retries the request once', async () => {
    const app = await signedInApp();
    app.api
      .on('POST', '/v1/auth/refresh', refreshingTo('access-2', 'refresh-2'))
      .on('POST', '/v1/posts', (request) => {
        if (bearerOf(request) !== 'Bearer access-2') {
          return problem(401, 'invalid_access_token');
        }

        return json(201, { id: 'post-1' });
      });

    const { data } = await app.services.api.POST('/v1/posts', { body: { text: 'Prvý' } });

    expect(data).toEqual({ id: 'post-1' });
    expect(app.api.paths().slice(1)).toEqual([
      'POST /v1/posts',
      'POST /v1/auth/refresh',
      'POST /v1/posts',
    ]);
    const retried = app.api.requestsTo('POST', '/v1/posts')[1];
    expect(bearerOf(retried)).toBe('Bearer access-2');
    expect(await bodyOf(retried)).toEqual({ text: 'Prvý' });
  });

  it('retries a rejected request only once', async () => {
    const app = await signedInApp();
    app.api
      .on('POST', '/v1/auth/refresh', refreshingTo('access-2', 'refresh-2'))
      .on('GET', '/v1/me', () => problem(401, 'invalid_access_token'));

    const { response } = await app.services.api.GET('/v1/me');

    expect(response.status).toBe(401);
    expect(app.api.requestsTo('GET', '/v1/me')).toHaveLength(2);
    expect(app.api.requestsTo('POST', '/v1/auth/refresh')).toHaveLength(1);
  });

  it('does not refresh on other authentication problems', async () => {
    const app = await signedInApp();
    app.api.on('GET', '/v1/me', () => problem(401, 'authentication_required'));

    await app.services.api.GET('/v1/me');

    expect(app.api.requestsTo('POST', '/v1/auth/refresh')).toHaveLength(0);
    expect(app.api.requestsTo('GET', '/v1/me')).toHaveLength(1);
  });

  it('refreshes once when concurrent requests are rejected', async () => {
    const app = await signedInApp();
    app.api
      .on('POST', '/v1/auth/refresh', refreshingTo('access-2', 'refresh-2'))
      .on('GET', '/v1/me', acceptingOnly('access-2'));

    const results = await Promise.all([
      app.services.api.GET('/v1/me'),
      app.services.api.GET('/v1/me'),
      app.services.api.GET('/v1/me'),
    ]);

    expect(results.map((result) => result.data)).toEqual([ME, ME, ME]);
    expect(app.api.requestsTo('POST', '/v1/auth/refresh')).toHaveLength(1);
    expect(app.api.requestsTo('GET', '/v1/me')).toHaveLength(6);
  });

  it('retries with a token refreshed meanwhile without refreshing again', async () => {
    const app = await signedInApp();
    let answerFirst: (response: Response) => void = () => undefined;
    app.api
      .on('POST', '/v1/auth/refresh', refreshingTo('access-2', 'refresh-2'))
      .on(
        'GET',
        '/v1/me',
        () => new Promise((resolve) => (answerFirst = resolve)),
        acceptingOnly('access-2'),
      );

    const slow = app.services.api.GET('/v1/me');
    await nextTick();
    app.clock.advance(900_000);
    await app.services.api.GET('/v1/me');
    answerFirst(problem(401, 'invalid_access_token'));

    expect((await slow).data).toEqual(ME);
    expect(app.api.requestsTo('POST', '/v1/auth/refresh')).toHaveLength(1);
  });

  it('signs out when the refresh token is rejected', async () => {
    const app = await signedInApp();
    app.api
      .on('POST', '/v1/auth/refresh', () => problem(401, 'invalid_refresh_token'))
      .on('GET', '/v1/me', () => problem(401, 'invalid_access_token'));

    const result = await app.services.api.GET('/v1/me');

    expect(result.response.status).toBe(409);
    expect(problemOf(result).code).toBe('session_changed');
    expect(app.services.session.status.get()).toBe('signedOut');
    expect(await app.tokens.read()).toBeUndefined();
    expect(app.api.requestsTo('GET', '/v1/me')).toHaveLength(1);
  });

  it('keeps the session when a refresh fails for a passing reason', async () => {
    const app = await signedInApp();
    app.api
      .on('POST', '/v1/auth/refresh', () => problem(503, 'service_unavailable'), networkFailure)
      .on('GET', '/v1/me', () => problem(401, 'invalid_access_token'));
    app.clock.advance(900_000);

    await app.services.api.GET('/v1/me');

    expect(app.services.session.status.get()).toBe('signedIn');
    expect((await app.tokens.read())?.refreshToken).toBe('refresh-1');
  });

  it('never sends a bearer token to refresh or logout', async () => {
    const app = await signedInApp();
    app.api
      .on('POST', '/v1/auth/refresh', refreshingTo('access-2', 'refresh-2'))
      .on('GET', '/v1/me', () => json(200, ME));
    app.clock.advance(900_000);
    await app.services.api.GET('/v1/me');

    await app.services.session.signOut();

    expect(bearerOf(app.api.requestsTo('POST', '/v1/auth/refresh')[0])).toBeNull();
    expect(bearerOf(app.api.requestsTo('POST', '/v1/auth/logout')[0])).toBeNull();
  });

  it('logs out with the current refresh token and forgets the tokens', async () => {
    const app = await signedInApp();

    const outcome = await app.services.session.signOut();

    expect(outcome.ok).toBe(true);
    expect(await bodyOf(app.api.requestsTo('POST', '/v1/auth/logout')[0])).toEqual({
      refreshToken: 'refresh-1',
    });
    expect(app.services.session.status.get()).toBe('signedOut');
    expect(await app.tokens.read()).toBeUndefined();
  });

  it('forgets the tokens even when the logout request fails', async () => {
    const app = await signedInApp();
    app.api.on('POST', '/v1/auth/logout', networkFailure).on('GET', '/v1/me', () => json(200, ME));

    await app.services.session.signOut();
    await app.services.api.GET('/v1/me');

    expect(app.services.session.status.get()).toBe('signedOut');
    expect(await app.tokens.read()).toBeUndefined();
    expect(bearerOf(app.api.requestsTo('GET', '/v1/me')[0])).toBeNull();
  });
});

describe('session storage', () => {
  it('still logs out on the server when the tokens cannot be deleted', async () => {
    const app = await signedInApp();
    app.secureStore.failDeletes = true;

    const outcome = await app.services.session.signOut();

    expect(outcome).toMatchObject({ ok: false, problem: { code: 'storage_unavailable' } });
    expect(app.services.session.status.get()).toBe('signedOut');
    expect(await bodyOf(app.api.requestsTo('POST', '/v1/auth/logout')[0])).toEqual({
      refreshToken: 'refresh-1',
    });
  });

  it('never restores on the next launch the tokens a failed sign-out could not delete', async () => {
    const secureStore = new InMemorySecureStore();
    const app = await signedInApp(secureStore);
    secureStore.failDeletes = true;
    await app.services.session.signOut();

    const nextLaunch = sessionApp(secureStore);
    await nextLaunch.services.session.restore();

    expect(nextLaunch.services.session.status.get()).toBe('signedOut');
    expect(nextLaunch.api.requests).toHaveLength(0);
  });

  it('restores on the next launch a session whose sign-out failed on the device and the server', async () => {
    const secureStore = new InMemorySecureStore();
    const app = await signedInApp(secureStore);
    app.api.on('POST', '/v1/auth/logout', networkFailure);
    secureStore.failWrites = true;
    secureStore.failDeletes = true;

    const outcome = await app.services.session.signOut();

    expect(outcome).toMatchObject({ ok: false, problem: { code: 'storage_unavailable' } });
    expect(app.services.session.status.get()).toBe('signedOut');
    expect(app.services.session.signOutUnfinished.get()).toBe(true);

    secureStore.failWrites = false;
    secureStore.failDeletes = false;
    const nextLaunch = sessionApp(secureStore);
    await nextLaunch.services.session.restore();

    expect(nextLaunch.services.session.status.get()).toBe('signedIn');
  });

  it('finishes a failed sign-out on the device and the server when retried', async () => {
    const secureStore = new InMemorySecureStore();
    const app = await signedInApp(secureStore);
    app.api.on('POST', '/v1/auth/logout', networkFailure, networkFailure, () => noContent());
    secureStore.failWrites = true;
    secureStore.failDeletes = true;
    await app.services.session.signOut();

    const stillFailing = await app.services.session.retrySignOut();

    expect(stillFailing).toMatchObject({ ok: false, problem: { code: 'storage_unavailable' } });
    expect(app.services.session.signOutUnfinished.get()).toBe(true);

    secureStore.failWrites = false;
    secureStore.failDeletes = false;
    const retried = await app.services.session.retrySignOut();

    expect(retried.ok).toBe(true);
    expect(app.services.session.signOutUnfinished.get()).toBe(false);
    expect(secureStore.entries.size).toBe(0);
    const logouts = app.api.requestsTo('POST', '/v1/auth/logout');
    expect(logouts).toHaveLength(3);
    expect(await bodyOf(logouts[2])).toEqual({ refreshToken: 'refresh-1' });
    const nextLaunch = sessionApp(secureStore);
    await nextLaunch.services.session.restore();
    expect(nextLaunch.services.session.status.get()).toBe('signedOut');
  });

  it('retries only the device part of a sign-out the server already revoked', async () => {
    const secureStore = new InMemorySecureStore();
    const app = await signedInApp(secureStore);
    secureStore.failWrites = true;
    secureStore.failDeletes = true;
    await app.services.session.signOut();
    secureStore.failWrites = false;
    secureStore.failDeletes = false;

    const retried = await app.services.session.retrySignOut();

    expect(retried.ok).toBe(true);
    expect(secureStore.entries.size).toBe(0);
    expect(app.api.requestsTo('POST', '/v1/auth/logout')).toHaveLength(1);
  });

  it('forgets an unfinished sign-out once a new sign-in is saved', async () => {
    const secureStore = new InMemorySecureStore();
    const app = await signedInApp(secureStore);
    secureStore.failWrites = true;
    secureStore.failDeletes = true;
    await app.services.session.signOut();
    secureStore.failWrites = false;
    secureStore.failDeletes = false;

    await app.services.emailAuth.signIn(CREDENTIALS);
    const retried = await app.services.session.retrySignOut();

    expect(retried.ok).toBe(true);
    expect(app.services.session.signOutUnfinished.get()).toBe(false);
    expect(app.services.session.status.get()).toBe('signedIn');
    expect((await app.tokens.read())?.refreshToken).toBe('refresh-1');
  });

  it('offers to finish a sign-out as soon as the tokens cannot be deleted', async () => {
    const secureStore = new InMemorySecureStore();
    const app = await signedInApp(secureStore);
    const logout = heldResponse();
    app.api.on('POST', '/v1/auth/logout', logout.responder, () => noContent());
    failStorage(secureStore, true);

    const signOut = app.services.session.signOut();
    await nextTick();

    expect(app.services.session.signOutUnfinished.get()).toBe(true);

    failStorage(secureStore, false);
    const retried = await app.services.session.retrySignOut();
    logout.answer(noContent());

    expect(retried.ok).toBe(true);
    expect(secureStore.entries.size).toBe(0);
    expect(await signOut).toMatchObject({ ok: false, problem: { code: 'storage_unavailable' } });
    expect(app.services.session.signOutUnfinished.get()).toBe(false);
  });

  it('keeps the unfinished state of a newer sign-out when an older logout settles late', async () => {
    const secureStore = new InMemorySecureStore();
    const app = await signedInApp(secureStore);
    const firstLogout = heldResponse();
    app.api.on('POST', '/v1/auth/logout', firstLogout.responder, networkFailure, () => noContent());

    const first = app.services.session.signOut();
    await nextTick();
    await signInAs(app, 'refresh-2');
    failStorage(secureStore, true);
    const second = await app.services.session.signOut();
    firstLogout.answer(problem(503, 'service_unavailable'));

    expect((await first).ok).toBe(true);
    expect(second).toMatchObject({ ok: false, problem: { code: 'storage_unavailable' } });
    expect(app.services.session.signOutUnfinished.get()).toBe(true);

    failStorage(secureStore, false);
    const retried = await app.services.session.retrySignOut();

    expect(retried.ok).toBe(true);
    const logouts = app.api.requestsTo('POST', '/v1/auth/logout');
    expect(logouts).toHaveLength(3);
    expect(await bodyOf(logouts[2])).toEqual({ refreshToken: 'refresh-2' });
  });

  it('never records an older failed sign-out into a newer session', async () => {
    const secureStore = new InMemorySecureStore();
    const app = await signedInApp(secureStore);
    const firstLogout = heldResponse();
    app.api.on('POST', '/v1/auth/logout', firstLogout.responder, () => noContent());
    failStorage(secureStore, true);

    const first = app.services.session.signOut();
    await nextTick();
    failStorage(secureStore, false);
    await signInAs(app, 'refresh-2');
    firstLogout.answer(problem(503, 'service_unavailable'));

    expect(await first).toMatchObject({ ok: false, problem: { code: 'storage_unavailable' } });
    expect(app.services.session.signOutUnfinished.get()).toBe(false);
    expect((await app.services.session.retrySignOut()).ok).toBe(true);
    expect(app.services.session.status.get()).toBe('signedIn');
    expect((await app.tokens.read())?.refreshToken).toBe('refresh-2');
    expect(app.api.requestsTo('POST', '/v1/auth/logout')).toHaveLength(1);
  });

  it('keeps a failed sign-out retryable when a later sign-in cannot be saved', async () => {
    const secureStore = new InMemorySecureStore();
    const app = await signedInApp(secureStore);
    const firstLogout = heldResponse();
    app.api.on('POST', '/v1/auth/logout', firstLogout.responder, () => noContent());
    failStorage(secureStore, true);

    const first = app.services.session.signOut();
    await nextTick();
    const signIn = await signInAs(app, 'refresh-2');
    firstLogout.answer(problem(503, 'service_unavailable'));

    expect(signIn).toMatchObject({ ok: false, problem: { code: 'storage_unavailable' } });
    expect(await first).toMatchObject({ ok: false, problem: { code: 'storage_unavailable' } });
    expect(app.services.session.signOutUnfinished.get()).toBe(true);
    expect(app.services.session.status.get()).toBe('signedOut');

    failStorage(secureStore, false);
    expect((await app.tokens.read())?.refreshToken).toBe('refresh-1');
    const retried = await app.services.session.retrySignOut();

    expect(retried.ok).toBe(true);
    expect(app.services.session.signOutUnfinished.get()).toBe(false);
    expect(secureStore.entries.size).toBe(0);
    const logouts = app.api.requestsTo('POST', '/v1/auth/logout');
    expect(logouts).toHaveLength(3);
    expect(await bodyOf(logouts[1])).toEqual({ refreshToken: 'refresh-2' });
    expect(await bodyOf(logouts[2])).toEqual({ refreshToken: 'refresh-1' });
  });

  it('keeps the unfinished state of a newer sign-out when an older retry settles late', async () => {
    const secureStore = new InMemorySecureStore();
    const app = await signedInApp(secureStore);
    const retriedLogout = heldResponse();
    app.api.on(
      'POST',
      '/v1/auth/logout',
      networkFailure,
      retriedLogout.responder,
      networkFailure,
      () => noContent(),
    );
    failStorage(secureStore, true);
    await app.services.session.signOut();
    failStorage(secureStore, false);

    const retry = app.services.session.retrySignOut();
    await nextTick();
    await signInAs(app, 'refresh-2');
    failStorage(secureStore, true);
    await app.services.session.signOut();
    retriedLogout.answer(noContent());

    expect((await retry).ok).toBe(true);
    expect(app.services.session.signOutUnfinished.get()).toBe(true);

    failStorage(secureStore, false);
    const retried = await app.services.session.retrySignOut();

    expect(retried.ok).toBe(true);
    expect(app.services.session.signOutUnfinished.get()).toBe(false);
    const logouts = app.api.requestsTo('POST', '/v1/auth/logout');
    expect(logouts).toHaveLength(4);
    expect(await bodyOf(logouts[3])).toEqual({ refreshToken: 'refresh-2' });
  });

  it('saves refreshed tokens later when their first save fails', async () => {
    const app = await signedInApp();
    app.api
      .on('POST', '/v1/auth/refresh', refreshingTo('access-2', 'refresh-2'))
      .on('GET', '/v1/me', acceptingOnly('access-2'));
    app.clock.advance(900_000);
    app.secureStore.failWrites = true;
    await app.services.api.GET('/v1/me');

    expect((await app.tokens.read())?.refreshToken).toBe('refresh-1');

    app.secureStore.failWrites = false;
    const { data } = await app.services.api.GET('/v1/me');

    expect(data).toEqual(ME);
    expect(await app.tokens.read()).toMatchObject({
      accessToken: 'access-2',
      refreshToken: 'refresh-2',
    });
    expect(app.api.requestsTo('POST', '/v1/auth/refresh')).toHaveLength(1);
  });

  it('saves refreshed tokens before retrying a request with a token refreshed meanwhile', async () => {
    const app = await signedInApp();
    let answerFirst: (response: Response) => void = () => undefined;
    const storedAtRetry: (string | undefined)[] = [];
    app.api.on('POST', '/v1/auth/refresh', refreshingTo('access-2', 'refresh-2')).on(
      'GET',
      '/v1/me',
      () => new Promise((resolve) => (answerFirst = resolve)),
      acceptingOnly('access-2'),
      async (request) => {
        storedAtRetry.push((await app.tokens.read())?.refreshToken);

        return acceptingOnly('access-2')(request);
      },
    );

    const slow = app.services.api.GET('/v1/me');
    await nextTick();
    app.clock.advance(900_000);
    app.secureStore.failWrites = true;
    await app.services.api.GET('/v1/me');
    app.secureStore.failWrites = false;
    answerFirst(problem(401, 'invalid_access_token'));

    expect((await slow).data).toEqual(ME);
    expect(storedAtRetry).toEqual(['refresh-2']);
    expect(app.api.requestsTo('POST', '/v1/auth/refresh')).toHaveLength(1);
  });

  it('answers a storage problem and stays signed out when a sign-in cannot be saved', async () => {
    const app = sessionApp();
    app.api
      .on('POST', '/v1/auth/login', () =>
        issuedSession({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
      )
      .on('POST', '/v1/auth/logout', () => noContent());
    await app.services.session.restore();
    app.secureStore.failWrites = true;

    const outcome = await app.services.emailAuth.signIn(CREDENTIALS);

    expect(outcome).toMatchObject({ ok: false, problem: { code: 'storage_unavailable' } });
    expect(app.services.session.status.get()).toBe('signedOut');
    expect(await bodyOf(app.api.requestsTo('POST', '/v1/auth/logout')[0])).toEqual({
      refreshToken: 'refresh-1',
    });
  });

  it('never restores refreshed tokens whose save lands after the sign-out', async () => {
    const app = await signedInApp();
    app.api
      .on('POST', '/v1/auth/refresh', refreshingTo('access-2', 'refresh-2'))
      .on('GET', '/v1/me', () => json(200, ME));
    app.clock.advance(900_000);
    const save = app.secureStore.holdNextWrite();

    const request = app.services.api.GET('/v1/me');
    await save.reached;
    const signOut = app.services.session.signOut();
    save.release();
    await signOut;

    expect((await request).response.status).toBe(409);
    expect(app.api.requestsTo('GET', '/v1/me')).toHaveLength(0);
    expect(app.services.session.status.get()).toBe('signedOut');
    expect(await app.tokens.read()).toBeUndefined();
    expect(await bodyOf(app.api.requestsTo('POST', '/v1/auth/logout')[0])).toEqual({
      refreshToken: 'refresh-2',
    });
  });

  it('keeps the new account when a refresh save of the old one lands late', async () => {
    const app = await signedInApp();
    app.api
      .on('POST', '/v1/auth/refresh', refreshingTo('access-2', 'refresh-2'))
      .on('GET', '/v1/me', () => json(200, ME));
    app.clock.advance(900_000);
    const save = app.secureStore.holdNextWrite();

    const request = app.services.api.GET('/v1/me');
    await save.reached;
    app.api.on('POST', '/v1/auth/login', () =>
      issuedSession({ accessToken: 'other-access', refreshToken: 'other-refresh' }),
    );
    const signOut = app.services.session.signOut();
    const signIn = app.services.emailAuth.signIn({
      email: 'other@example.com',
      password: 'another long password',
    });
    save.release();
    await signOut;

    expect((await signIn).ok).toBe(true);
    expect((await request).response.status).toBe(409);
    expect(app.services.session.status.get()).toBe('signedIn');
    expect((await app.tokens.read())?.refreshToken).toBe('other-refresh');
    expect(app.api.requestsTo('GET', '/v1/me')).toHaveLength(0);
  });

  it('drops a request queued behind a refresh when the account switches', async () => {
    const app = await signedInApp();
    let answerRefresh: (response: Response) => void = () => undefined;
    app.api
      .on('POST', '/v1/auth/refresh', () => new Promise((resolve) => (answerRefresh = resolve)))
      .on('POST', '/v1/auth/login', () =>
        issuedSession({ accessToken: 'other-access', refreshToken: 'other-refresh' }),
      )
      .on('POST', '/v1/posts', () => json(201, { id: 'post-1' }));
    app.clock.advance(900_000);

    const queued = app.services.api.POST('/v1/posts', { body: { text: 'Prvý' } });
    await nextTick();
    await app.services.session.signOut();
    await app.services.emailAuth.signIn({
      email: 'other@example.com',
      password: 'another long password',
    });
    answerRefresh(issuedSession({ accessToken: 'access-2', refreshToken: 'refresh-2' }));

    expect((await queued).response.status).toBe(409);
    expect(app.api.requestsTo('POST', '/v1/posts')).toHaveLength(0);
    expect((await app.tokens.read())?.refreshToken).toBe('other-refresh');
  });

  it('lets only the latest sign-in attempt win and logs out the superseded one', async () => {
    const app = sessionApp();
    let answerFirst: (response: Response) => void = () => undefined;
    app.api
      .on('POST', '/v1/auth/login', () => new Promise((resolve) => (answerFirst = resolve)))
      .on('POST', '/v1/auth/register', () =>
        issuedSession({ accessToken: 'second-access', refreshToken: 'second-refresh' }),
      )
      .on('POST', '/v1/auth/logout', () => noContent());
    await app.services.session.restore();

    const first = app.services.emailAuth.signIn(CREDENTIALS);
    await nextTick();
    const second = await app.services.emailAuth.register(CREDENTIALS);
    answerFirst(issuedSession({ accessToken: 'first-access', refreshToken: 'first-refresh' }));

    expect(await first).toMatchObject({ ok: false, problem: { code: 'sign_in_superseded' } });
    expect(second.ok).toBe(true);
    expect(app.services.session.status.get()).toBe('signedIn');
    expect((await app.tokens.read())?.refreshToken).toBe('second-refresh');
    expect(await bodyOf(app.api.requestsTo('POST', '/v1/auth/logout')[0])).toEqual({
      refreshToken: 'first-refresh',
    });
  });

  it('supersedes a sign-in whose save finishes after a newer attempt began', async () => {
    const app = sessionApp();
    let answerSecond: (response: Response) => void = () => undefined;
    app.api
      .on('POST', '/v1/auth/login', () =>
        issuedSession({ accessToken: 'first-access', refreshToken: 'first-refresh' }),
      )
      .on('POST', '/v1/auth/register', () => new Promise((resolve) => (answerSecond = resolve)))
      .on('POST', '/v1/auth/logout', () => noContent());
    await app.services.session.restore();
    const save = app.secureStore.holdNextWrite();

    const first = app.services.emailAuth.signIn(CREDENTIALS);
    await save.reached;
    const second = app.services.emailAuth.register(CREDENTIALS);
    save.release();

    expect(await first).toMatchObject({ ok: false, problem: { code: 'sign_in_superseded' } });
    expect(app.services.session.status.get()).toBe('signedOut');
    expect(await app.tokens.read()).toBeUndefined();
    expect(await bodyOf(app.api.requestsTo('POST', '/v1/auth/logout')[0])).toEqual({
      refreshToken: 'first-refresh',
    });

    answerSecond(issuedSession({ accessToken: 'second-access', refreshToken: 'second-refresh' }));

    expect((await second).ok).toBe(true);
    expect(app.services.session.status.get()).toBe('signedIn');
    expect((await app.tokens.read())?.refreshToken).toBe('second-refresh');
  });

  it('never restores a superseded sign-in when the newer one cannot be saved', async () => {
    const secureStore = new InMemorySecureStore();
    const app = sessionApp(secureStore);
    app.api
      .on('POST', '/v1/auth/login', () =>
        issuedSession({ accessToken: 'first-access', refreshToken: 'first-refresh' }),
      )
      .on('POST', '/v1/auth/register', () =>
        issuedSession({ accessToken: 'second-access', refreshToken: 'second-refresh' }),
      )
      .on('POST', '/v1/auth/logout', () => noContent());
    await app.services.session.restore();
    const firstSave = secureStore.holdNextWrite();
    const nextWrite = secureStore.holdNextWrite();

    const first = app.services.emailAuth.signIn(CREDENTIALS);
    await firstSave.reached;
    const second = app.services.emailAuth.register(CREDENTIALS);
    await nextTick();
    firstSave.release();
    await nextWrite.reached;
    secureStore.failWrites = true;
    nextWrite.release();

    expect(await first).toMatchObject({ ok: false, problem: { code: 'sign_in_superseded' } });
    expect(await second).toMatchObject({ ok: false, problem: { code: 'storage_unavailable' } });

    secureStore.failWrites = false;
    const nextLaunch = sessionApp(secureStore);
    await nextLaunch.services.session.restore();

    expect(nextLaunch.services.session.status.get()).toBe('signedOut');
    expect(await nextLaunch.tokens.read()).toBeUndefined();
  });
});
