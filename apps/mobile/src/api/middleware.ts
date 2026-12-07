import type { Middleware } from 'openapi-fetch';
import { APP_VERSION_HEADER, PLATFORM_HEADER, type AppClient } from './app-client';
import { sessionChanged } from './authenticated-fetch';
import { isApiRequest, readJson, type Fetch } from './http';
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

export function onlyThroughTransport(transport: Fetch): Middleware {
  return {
    onRequest({ request, options }) {
      if (options.fetch !== transport) {
        return sessionChanged();
      }

      return request;
    },
  };
}
