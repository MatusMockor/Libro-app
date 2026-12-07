import type { paths } from '@libro/contracts';
import createClient, { type Client, type Middleware } from 'openapi-fetch';
import type { AppClient } from './app-client';
import { authenticatedFetch, sessionBoundFetch } from './authenticated-fetch';
import type { Fetch } from './http';
import { appClientHeaders, appUpdateRequiredListener, onlyThroughTransport } from './middleware';
import { toApiProblem, type ApiProblem } from './problem';
import type { SessionCredentials } from './session-credentials';

export type ApiClient = Client<paths>;

export type { Fetch } from './http';

export interface ApiClientOptions {
  readonly baseUrl: string;
  readonly appClient: AppClient | undefined;
  readonly credentials?: SessionCredentials;
  readonly onAppUpdateRequired: () => void;
  readonly fetch?: Fetch;
}

export interface SessionBoundClientOptions extends ApiClientOptions {
  readonly credentials: SessionCredentials;
}

export interface SessionBoundClients {
  boundTo(generation: number): ApiClient;
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const apiOrigin = new URL(options.baseUrl).origin;

  return clientOver(options, apiOrigin, unboundTransport(options, apiOrigin));
}

export function sessionBoundClients(options: SessionBoundClientOptions): SessionBoundClients {
  const apiOrigin = new URL(options.baseUrl).origin;

  return {
    boundTo: (generation) => {
      const transport = sessionBoundFetch(
        senderOf(options),
        options.credentials,
        apiOrigin,
        generation,
      );

      return clientOver(options, apiOrigin, transport, [onlyThroughTransport(transport)]);
    },
  };
}

function clientOver(
  options: ApiClientOptions,
  apiOrigin: string,
  transport: Fetch,
  guards: readonly Middleware[] = [],
): ApiClient {
  const client = createClient<paths>({
    baseUrl: options.baseUrl,
    redirect: 'error',
    fetch: transport,
  });

  client.use(...guards, appUpdateRequiredListener(options.onAppUpdateRequired, apiOrigin));
  if (options.appClient !== undefined) {
    client.use(appClientHeaders(options.appClient, apiOrigin));
  }

  return client;
}

function senderOf(options: ApiClientOptions): Fetch {
  return (request) => (options.fetch ?? globalThis.fetch)(request);
}

function unboundTransport(options: ApiClientOptions, apiOrigin: string): Fetch {
  const send = senderOf(options);
  if (options.credentials === undefined) {
    return send;
  }

  return authenticatedFetch(send, options.credentials, apiOrigin);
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
