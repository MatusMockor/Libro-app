import { describe, expect, it } from '@jest/globals';
import {
  appClientOf,
  createApiClient,
  isAppUpdateRequired,
  problemOf,
  SecureStoreTokenStore,
  sessionBoundClients,
  type ApiClientOptions,
  type AppClient,
  type Fetch,
  type SessionTokens,
} from '../../src/api';
import { HttpAuthApi } from '../../src/auth/auth-api';
import { SessionManager } from '../../src/auth/session-manager';
import { InMemorySecureStore } from '../support/in-memory-secure-store';
import { ManualClock } from '../support/manual-clock';

const BASE_URL = 'http://api.test';

const IOS_CLIENT: AppClient = { version: '1.2.3', platform: 'ios' };

const SIGNED_IN: SessionTokens = {
  accessToken: 'access-token',
  refreshToken: 'refresh-token',
  accessTokenExpiresAt: new ManualClock().now() + 900_000,
};

interface FakeServer {
  readonly fetch: Fetch;
  readonly requests: Request[];
}

function serverAnswering(response: () => Response): FakeServer {
  const requests: Request[] = [];

  return {
    requests,
    fetch: (request) => {
      requests.push(request);

      return Promise.resolve(response());
    },
  };
}

function json(status: number, body: unknown, contentType = 'application/json'): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': contentType } });
}

function problem(status: number, code: string, extra: Record<string, unknown> = {}): Response {
  return json(
    status,
    {
      type: 'about:blank',
      title: 'Problem',
      status,
      detail: `Problem ${code}`,
      instance: '/v1/me',
      code,
      ...extra,
    },
    'application/problem+json; charset=utf-8',
  );
}

async function sessionWith(server: FakeServer, tokens: SessionTokens): Promise<SessionManager> {
  const store = new SecureStoreTokenStore(new InMemorySecureStore());
  await store.save(tokens);
  const sessions = new SessionManager({
    store,
    api: new HttpAuthApi(
      createApiClient({
        baseUrl: BASE_URL,
        appClient: IOS_CLIENT,
        onAppUpdateRequired: () => undefined,
        fetch: server.fetch,
      }),
    ),
    clock: new ManualClock(),
  });
  await sessions.restore();

  return sessions;
}

type ClientOverrides = Partial<
  Pick<ApiClientOptions, 'appClient' | 'credentials' | 'onAppUpdateRequired'>
>;

function clientFor(server: FakeServer, overrides: ClientOverrides = {}) {
  return createApiClient({
    baseUrl: BASE_URL,
    appClient: IOS_CLIENT,
    onAppUpdateRequired: () => undefined,
    ...overrides,
    fetch: server.fetch,
  });
}

function countingUpdates(): { readonly count: () => number; readonly listener: () => void } {
  let updatesRequired = 0;

  return {
    count: () => updatesRequired,
    listener: () => {
      updatesRequired += 1;
    },
  };
}

describe('api client', () => {
  it('sends the app version, the platform and the stored access token', async () => {
    const server = serverAnswering(() => json(200, { id: 'user-1', email: 'reader@example.com' }));
    const client = clientFor(server, { credentials: await sessionWith(server, SIGNED_IN) });

    const { data } = await client.GET('/v1/me');

    expect(data).toEqual({ id: 'user-1', email: 'reader@example.com' });
    const [request] = server.requests;
    expect(request?.url).toBe(`${BASE_URL}/v1/me`);
    expect(request?.headers.get('X-App-Version')).toBe('1.2.3');
    expect(request?.headers.get('X-Platform')).toBe('ios');
    expect(request?.headers.get('Authorization')).toBe('Bearer access-token');
  });

  it('sends no authorization when nobody is signed in', async () => {
    const server = serverAnswering(() => json(200, { status: 'ok' }));

    await clientFor(server).GET('/health');

    expect(server.requests[0]?.headers.has('Authorization')).toBe(false);
  });

  it('sends no authorization after the tokens were cleared', async () => {
    const server = serverAnswering(() => json(200, { status: 'ok' }));
    const sessions = await sessionWith(server, SIGNED_IN);
    const client = clientFor(server, { credentials: sessions });

    await sessions.signOut();
    server.requests.length = 0;
    await client.GET('/health');

    expect(server.requests[0]?.headers.has('Authorization')).toBe(false);
  });

  it('sends neither the token nor the app headers to another origin', async () => {
    const server = serverAnswering(() => json(200, { status: 'ok' }));
    const client = clientFor(server, { credentials: await sessionWith(server, SIGNED_IN) });

    await client.GET('/health', { baseUrl: 'https://elsewhere.test' });

    const [request] = server.requests;
    expect(request?.url).toBe('https://elsewhere.test/health');
    expect(request?.headers.has('Authorization')).toBe(false);
    expect(request?.headers.has('X-App-Version')).toBe(false);
    expect(request?.headers.has('X-Platform')).toBe(false);
  });

  it('refuses to follow redirects', async () => {
    const server = serverAnswering(() => json(200, { status: 'ok' }));

    await clientFor(server).GET('/health');

    expect(server.requests[0]?.redirect).toBe('error');
  });

  it('ignores a 426 from another origin', async () => {
    const server = serverAnswering(() => problem(426, 'app_update_required'));
    const updates = countingUpdates();
    const client = clientFor(server, { onAppUpdateRequired: updates.listener });

    await client.GET('/health', { baseUrl: 'https://elsewhere.test' });

    expect(updates.count()).toBe(0);
  });

  it('sends no app headers outside ios and android', async () => {
    const server = serverAnswering(() => json(200, { status: 'ok' }));

    await clientFor(server, { appClient: appClientOf('web', '1.2.3') }).GET('/health');

    expect(server.requests[0]?.headers.has('X-App-Version')).toBe(false);
    expect(server.requests[0]?.headers.has('X-Platform')).toBe(false);
  });

  it('sends only the request fields the caller gives', async () => {
    const server = serverAnswering(() => json(201, {}));
    const client = clientFor(server);

    await client.POST('/v1/posts', { body: { text: 'Prvý príspevok' } });
    await client.POST('/v1/reading-sessions', {
      body: { workId: '0b7e7f5c-4a8e-4c43-9a51-2f1c0f3f4a10' },
    });
    await client.POST('/v1/reading-sessions/{sessionId}/join', {
      params: { path: { sessionId: '0b7e7f5c-4a8e-4c43-9a51-2f1c0f3f4a11' } },
    });

    const [post, session] = server.requests;
    expect(await post?.json()).toEqual({ text: 'Prvý príspevok' });
    expect(await session?.json()).toEqual({ workId: '0b7e7f5c-4a8e-4c43-9a51-2f1c0f3f4a10' });
  });

  it('keeps fields it does not know', async () => {
    const server = serverAnswering(() =>
      json(200, { id: 'user-1', email: 'reader@example.com', addedLater: 'kept' }),
    );

    const { data } = await clientFor(server).GET('/v1/me');

    expect(data).toEqual({ id: 'user-1', email: 'reader@example.com', addedLater: 'kept' });
  });

  it('reports an outdated app distinctly', async () => {
    const server = serverAnswering(() => problem(426, 'app_update_required'));
    const updates = countingUpdates();
    const client = clientFor(server, { onAppUpdateRequired: updates.listener });

    const apiProblem = problemOf(await client.GET('/v1/me'));

    expect(apiProblem).toMatchObject({ status: 426, code: 'app_update_required' });
    expect(isAppUpdateRequired(apiProblem)).toBe(true);
    expect(updates.count()).toBe(1);
  });

  it('ignores a 426 that is no problem details', async () => {
    const server = serverAnswering(() => json(426, { code: 'app_update_required' }));
    const updates = countingUpdates();
    const client = clientFor(server, { onAppUpdateRequired: updates.listener });

    const apiProblem = problemOf(await client.GET('/v1/me'));

    expect(apiProblem.code).toBe('unexpected_response');
    expect(isAppUpdateRequired(apiProblem)).toBe(false);
    expect(updates.count()).toBe(0);
  });

  it('maps other problems by their code', async () => {
    const server = serverAnswering(() =>
      problem(401, 'invalid_access_token', { addedLater: 'ignored' }),
    );
    const updates = countingUpdates();
    const client = clientFor(server, { onAppUpdateRequired: updates.listener });

    const apiProblem = problemOf(await client.GET('/v1/me'));

    expect(apiProblem).toEqual({
      status: 401,
      code: 'invalid_access_token',
      title: 'Problem',
      detail: 'Problem invalid_access_token',
      errors: [],
    });
    expect(isAppUpdateRequired(apiProblem)).toBe(false);
    expect(updates.count()).toBe(0);
  });

  it('maps validation errors and drops malformed ones', async () => {
    const server = serverAnswering(() =>
      problem(400, 'validation_failed', {
        errors: [
          { path: 'email', message: 'Invalid email', code: 'invalid_format', addedLater: 1 },
          { path: 'password', message: 'Too short' },
          { path: 1, message: 'Bad path', code: 'invalid_type' },
          'not an error',
        ],
      }),
    );

    const result = await clientFor(server).POST('/v1/auth/login', {
      body: { email: 'not-an-email', password: 'secret-password' },
    });

    expect(problemOf(result)).toMatchObject({
      status: 400,
      code: 'validation_failed',
      errors: [{ path: 'email', message: 'Invalid email', code: 'invalid_format' }],
    });
    expect(problemOf(result).errors).toHaveLength(1);
  });

  it('maps a json error that is no problem details', async () => {
    const server = serverAnswering(() => json(400, { code: 'validation_failed' }));

    const apiProblem = problemOf(await clientFor(server).GET('/v1/me'));

    expect(apiProblem.code).toBe('unexpected_response');
  });

  it('maps a response that is no problem', async () => {
    const server = serverAnswering(() => new Response('<html>Bad gateway</html>', { status: 502 }));

    const apiProblem = problemOf(await clientFor(server).GET('/v1/me'));

    expect(apiProblem).toEqual({
      status: 502,
      code: 'unexpected_response',
      title: undefined,
      detail: undefined,
      errors: [],
    });
  });
});

describe('session bound clients', () => {
  async function boundClient(server: FakeServer) {
    const sessions = await sessionWith(server, SIGNED_IN);
    const client = sessionBoundClients({
      baseUrl: BASE_URL,
      appClient: IOS_CLIENT,
      onAppUpdateRequired: () => undefined,
      credentials: sessions,
      fetch: server.fetch,
    }).boundTo(sessions.currentGeneration());
    server.requests.length = 0;

    return client;
  }

  it('sends a request of the current session with its token', async () => {
    const server = serverAnswering(() => json(200, { id: 'user-1', email: 'reader@example.com' }));
    const client = await boundClient(server);

    const { response } = await client.GET('/v1/me');

    expect(response.status).toBe(200);
    expect(server.requests[0]?.headers.get('Authorization')).toBe('Bearer access-token');
  });

  it('answers session_changed without sending a request to another origin', async () => {
    const server = serverAnswering(() => json(200, { status: 'ok' }));
    const client = await boundClient(server);

    const result = await client.GET('/health', { baseUrl: 'https://elsewhere.test' });

    expect(problemOf(result).code).toBe('session_changed');
    expect(server.requests).toHaveLength(0);
  });

  it('answers session_changed without sending a request through another fetch', async () => {
    const server = serverAnswering(() => json(200, { status: 'ok' }));
    const other = serverAnswering(() => json(200, { status: 'ok' }));
    const client = await boundClient(server);

    const result = await client.GET('/v1/me', { fetch: other.fetch });

    expect(problemOf(result).code).toBe('session_changed');
    expect(server.requests).toHaveLength(0);
    expect(other.requests).toHaveLength(0);
  });
});
