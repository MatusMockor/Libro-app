import type { AppClient } from '../api/app-client';

export interface GoogleClient {
  readonly clientId: string;
  readonly redirectScheme: string;
}

export interface GoogleClientConfig {
  readonly googleIosClientId?: unknown;
  readonly googleIosRedirectScheme?: unknown;
}

export function googleClientFor(
  appClient: AppClient | undefined,
  config: GoogleClientConfig | undefined,
): GoogleClient | undefined {
  if (appClient?.platform !== 'ios') {
    return undefined;
  }

  const clientId = config?.googleIosClientId;
  const redirectScheme = config?.googleIosRedirectScheme;
  if (typeof clientId !== 'string' || typeof redirectScheme !== 'string') {
    return undefined;
  }

  return { clientId, redirectScheme };
}
