import type { Middleware } from 'openapi-fetch';
import { APP_VERSION_HEADER, PLATFORM_HEADER, type AppClient } from './app-client';
import {
  isAppUpdateRequired,
  isProblemMediaType,
  PROBLEM_MEDIA_TYPE,
  SESSION_CHANGED,
  toApiProblem,
} from './problem';
import type { BoundAccessToken, SessionCredentials } from './session-credentials';

const UPGRADE_REQUIRED_STATUS = 426;
const UNAUTHORIZED_STATUS = 401;
const CONFLICT_STATUS = 409;
const INVALID_ACCESS_TOKEN = 'invalid_access_token';
const AUTHORIZATION_HEADER = 'Authorization';

export function appClientHeaders(client: AppClient, apiOrigin: string): Middleware {
  return {
    onRequest({ request }) {
      if (!isApiRequest(request, apiOrigin)) {
        return request;
      }

      request.headers.set(APP_VERSION_HEADER, client.version);
      request.headers.set(PLATFORM_HEADER, client.platform);

      return request;
    },
  };
}

interface SentWithToken {
  readonly token: BoundAccessToken;
  readonly retry: Request;
}

export function bearerAuthentication(
  credentials: SessionCredentials,
  apiOrigin: string,
): Middleware {
  const sent = new Map<string, SentWithToken>();

  return {
    async onRequest({ request, id }) {
      if (!isApiRequest(request, apiOrigin)) {
        return request;
      }

      const generation = credentials.currentGeneration();
      const token = await credentials.accessToken();
      if (!credentials.isCurrent(generation)) {
        return sessionChanged();
      }

      if (token === undefined) {
        return request;
      }

      request.headers.set(AUTHORIZATION_HEADER, bearer(token.accessToken));
      sent.set(id, { token, retry: request.clone() });

      return request;
    },
    async onResponse({ response, id, options }) {
      const original = sent.get(id);
      sent.delete(id);
      if (original === undefined || !(await isInvalidAccessToken(response))) {
        return undefined;
      }

      const renewed = await credentials.renew(original.token);
      if (!credentials.isCurrent(original.token.generation)) {
        return sessionChanged();
      }

      if (renewed === undefined || renewed.accessToken === original.token.accessToken) {
        return undefined;
      }

      if (renewed.generation !== original.token.generation) {
        return sessionChanged();
      }

      original.retry.headers.set(AUTHORIZATION_HEADER, bearer(renewed.accessToken));

      return options.fetch(original.retry);
    },
    onError({ id }) {
      sent.delete(id);
    },
  };
}

export function appUpdateRequiredListener(
  onAppUpdateRequired: () => void,
  apiOrigin: string,
): Middleware {
  return {
    async onResponse({ request, response }) {
      const contentType = response.headers.get('Content-Type');
      if (!isApiRequest(request, apiOrigin)) {
        return undefined;
      }

      if (response.status !== UPGRADE_REQUIRED_STATUS || !isProblemMediaType(contentType)) {
        return undefined;
      }

      const problem = toApiProblem(response.status, contentType, await readJson(response.clone()));
      if (isAppUpdateRequired(problem)) {
        onAppUpdateRequired();
      }

      return undefined;
    },
  };
}

function sessionChanged(): Response {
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

function isApiRequest(request: Request, apiOrigin: string): boolean {
  return new URL(request.url).origin === apiOrigin;
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}
