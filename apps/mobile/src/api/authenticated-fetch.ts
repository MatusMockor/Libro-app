import { isApiRequest, readJson, type Fetch } from './http';
import { isProblemMediaType, PROBLEM_MEDIA_TYPE, SESSION_CHANGED, toApiProblem } from './problem';
import type { BoundAccessToken, SessionCredentials } from './session-credentials';

const UNAUTHORIZED_STATUS = 401;
const CONFLICT_STATUS = 409;
const INVALID_ACCESS_TOKEN = 'invalid_access_token';
const AUTHORIZATION_HEADER = 'Authorization';

export function authenticatedFetch(
  send: Fetch,
  credentials: SessionCredentials,
  apiOrigin: string,
): Fetch {
  return (request) => {
    if (!isApiRequest(request, apiOrigin)) {
      return send(request);
    }

    return authorized(send, credentials, request, credentials.currentGeneration());
  };
}

export function sessionBoundFetch(
  send: Fetch,
  credentials: SessionCredentials,
  apiOrigin: string,
  generation: number,
): Fetch {
  return async (request) => {
    if (!isApiRequest(request, apiOrigin)) {
      return sessionChanged();
    }

    return authorized(send, credentials, request, generation);
  };
}

async function authorized(
  send: Fetch,
  credentials: SessionCredentials,
  request: Request,
  generation: number,
): Promise<Response> {
  if (!credentials.isCurrent(generation)) {
    return sessionChanged();
  }

  const token = await credentials.accessToken();
  if (!credentials.isCurrent(generation)) {
    return sessionChanged();
  }

  if (token !== undefined && token.generation !== generation) {
    return sessionChanged();
  }

  if (token === undefined) {
    return send(request);
  }

  request.headers.set(AUTHORIZATION_HEADER, bearer(token.accessToken));
  const retry = request.clone();
  const response = await send(request);
  if (!(await isInvalidAccessToken(response))) {
    return response;
  }

  return retryRenewed(send, credentials, { token, retry, response });
}

interface Rejected {
  readonly token: BoundAccessToken;
  readonly retry: Request;
  readonly response: Response;
}

async function retryRenewed(
  send: Fetch,
  credentials: SessionCredentials,
  rejected: Rejected,
): Promise<Response> {
  const renewed = await credentials.renew(rejected.token);
  if (!credentials.isCurrent(rejected.token.generation)) {
    return sessionChanged();
  }

  if (renewed === undefined || renewed.accessToken === rejected.token.accessToken) {
    return rejected.response;
  }

  if (renewed.generation !== rejected.token.generation) {
    return sessionChanged();
  }

  rejected.retry.headers.set(AUTHORIZATION_HEADER, bearer(renewed.accessToken));

  return send(rejected.retry);
}

export function sessionChanged(): Response {
  return new Response(
    JSON.stringify({
      type: 'about:blank',
      title: 'Session changed',
      status: CONFLICT_STATUS,
      code: SESSION_CHANGED,
    }),
    { status: CONFLICT_STATUS, headers: { 'Content-Type': PROBLEM_MEDIA_TYPE } },
  );
}

async function isInvalidAccessToken(response: Response): Promise<boolean> {
  const contentType = response.headers.get('Content-Type');
  if (response.status !== UNAUTHORIZED_STATUS || !isProblemMediaType(contentType)) {
    return false;
  }

  const problem = toApiProblem(response.status, contentType, await readJson(response.clone()));

  return problem.code === INVALID_ACCESS_TOKEN;
}

function bearer(accessToken: string): string {
  return `Bearer ${accessToken}`;
}
