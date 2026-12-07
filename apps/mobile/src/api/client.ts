import type { paths } from '@libro/contracts';
import createClient, { type Client } from 'openapi-fetch';
import type { AppClient } from './app-client';
import { authenticatedFetch } from './authenticated-fetch';
import type { Fetch } from './http';
import { appClientHeaders, appUpdateRequiredListener } from './middleware';
import { toApiProblem, type ApiProblem } from './problem';
import type { SessionCredentials } from './session-credentials';

export type ApiClient = Client<paths>;

export type { Fetch } from './http';

export interface ApiClientOptions {
  readonly baseUrl: string;
  readonly appClient: AppClient | undefined;
  readonly credentials?: SessionCredentials;
  readonly sessionGeneration?: number;
  readonly onAppUpdateRequired: () => void;
  readonly fetch?: Fetch;
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const apiOrigin = new URL(options.baseUrl).origin;
  const client = createClient<paths>({
    baseUrl: options.baseUrl,
    redirect: 'error',
    fetch: transportFor(options, apiOrigin),
  });

  client.use(appUpdateRequiredListener(options.onAppUpdateRequired, apiOrigin));
  if (options.appClient !== undefined) {
    client.use(appClientHeaders(options.appClient, apiOrigin));
  }

  return client;
}

function transportFor(options: ApiClientOptions, apiOrigin: string): Fetch {
  const send: Fetch = (request) => (options.fetch ?? globalThis.fetch)(request);
  if (options.credentials === undefined) {
    return send;
  }

  return authenticatedFetch(send, options.credentials, apiOrigin, options.sessionGeneration);
}

export interface SessionBoundClients {
  boundTo(generation: number): ApiClient;
}

export function sessionBoundClients(options: ApiClientOptions): SessionBoundClients {
  return {
    boundTo: (generation) => createApiClient({ ...options, sessionGeneration: generation }),
  };
}

export interface FailedApiResult {
  readonly error?: unknown;
  readonly response: Response;
}

export function problemOf(result: FailedApiResult): ApiProblem {
  return toApiProblem(
    result.response.status,
    result.response.headers.get('Content-Type'),
    result.error,
  );
}
