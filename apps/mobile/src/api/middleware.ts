import type { Middleware } from 'openapi-fetch';
import type { AccessTokenSource } from './access-token-source';
import { APP_VERSION_HEADER, PLATFORM_HEADER, type AppClient } from './app-client';
import { isAppUpdateRequired, isProblemMediaType, toApiProblem } from './problem';

const UPGRADE_REQUIRED_STATUS = 426;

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

export function bearerAuthentication(tokens: AccessTokenSource, apiOrigin: string): Middleware {
  return {
    async onRequest({ request }) {
      if (!isApiRequest(request, apiOrigin)) {
        return request;
      }

      const accessToken = await tokens.current();
      if (accessToken === undefined) {
        return request;
      }

      request.headers.set('Authorization', `Bearer ${accessToken}`);

      return request;
    },
  };
}

export function appUpdateRequiredListener(onAppUpdateRequired: () => void): Middleware {
  return {
    async onResponse({ response }) {
      const contentType = response.headers.get('Content-Type');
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
