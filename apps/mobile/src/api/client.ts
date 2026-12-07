import type { paths } from '@libro/contracts';
import createClient, { type Client } from 'openapi-fetch';
import type { AccessTokenSource } from './access-token-source';
import type { AppClient } from './app-client';
import { appClientHeaders, appUpdateRequiredListener, bearerAuthentication } from './middleware';
import { toApiProblem, type ApiProblem } from './problem';

export type ApiClient = Client<paths>;

export type Fetch = (input: Request) => Promise<Response>;

export interface ApiClientOptions {
  readonly baseUrl: string;
  readonly appClient: AppClient | undefined;
  readonly tokens: AccessTokenSource;
  readonly onAppUpdateRequired: () => void;
  readonly fetch?: Fetch;
}

export function createApiClient(options: ApiClientOptions): ApiClient {
  const client = createClient<paths>({
    baseUrl: options.baseUrl,
    ...(options.fetch === undefined ? {} : { fetch: options.fetch }),
  });

  const apiOrigin = new URL(options.baseUrl).origin;
  if (options.appClient !== undefined) {
    client.use(appClientHeaders(options.appClient, apiOrigin));
  }
  client.use(bearerAuthentication(options.tokens, apiOrigin));
  client.use(appUpdateRequiredListener(options.onAppUpdateRequired));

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
