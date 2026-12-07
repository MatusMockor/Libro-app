import type { paths } from '@libro/contracts';
import createClient, { type Client } from 'openapi-fetch';
import type { AppClient } from './app-client';
import { appClientHeaders, appUpdateRequiredListener, bearerAuthentication } from './middleware';
import { toApiProblem, type ApiProblem } from './problem';
import type { SessionCredentials } from './session-credentials';

export type ApiClient = Client<paths>;

export type Fetch = (input: Request) => Promise<Response>;

export interface ApiClientOptions {
  readonly baseUrl: string;
  readonly appClient: AppClient | undefined;
  readonly credentials?: SessionCredentials;
  readonly onAppUpdateRequired: () => void;
  readonly fetch?: Fetch;
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const client = createClient<paths>({
    baseUrl: options.baseUrl,
    redirect: 'error',
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
  });

  const apiOrigin = new URL(options.baseUrl).origin;
  client.use(appUpdateRequiredListener(options.onAppUpdateRequired, apiOrigin));
  if (options.appClient !== undefined) {
    client.use(appClientHeaders(options.appClient, apiOrigin));
  }
  if (options.credentials !== undefined) {
    client.use(bearerAuthentication(options.credentials, apiOrigin));
  }

  return client;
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
