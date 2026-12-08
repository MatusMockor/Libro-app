import type { AppClient, AppPlatform } from '../api/app-client';

export interface IosGoogleClient {
  readonly kind: 'ios';
  readonly clientId: string;
  readonly redirectScheme: string;
}

export interface AndroidGoogleClient {
  readonly kind: 'android';
  readonly serverClientId: string;
}

export type GoogleClient = IosGoogleClient | AndroidGoogleClient;

export interface GoogleClientConfig {
  readonly googleIosClientId?: unknown;
  readonly googleIosRedirectScheme?: unknown;
  readonly googleWebClientId?: unknown;
}

type GoogleClientResolver = (config: GoogleClientConfig) => GoogleClient | undefined;

const GOOGLE_CLIENTS: Record<AppPlatform, GoogleClientResolver> = {
  ios: iosGoogleClient,
  android: androidGoogleClient,
};

export function googleClientFor(
  appClient: AppClient | undefined,
  config: GoogleClientConfig | undefined,
): GoogleClient | undefined {
  if (appClient === undefined || config === undefined) {
    return undefined;
  }

  return GOOGLE_CLIENTS[appClient.platform](config);
}

function iosGoogleClient(config: GoogleClientConfig): IosGoogleClient | undefined {
  const clientId = config.googleIosClientId;
  const redirectScheme = config.googleIosRedirectScheme;
  if (typeof clientId !== 'string' || typeof redirectScheme !== 'string') {
    return undefined;
  }

  return { kind: 'ios', clientId, redirectScheme };
}

function androidGoogleClient(config: GoogleClientConfig): AndroidGoogleClient | undefined {
  const serverClientId = config.googleWebClientId;
  if (typeof serverClientId !== 'string') {
    return undefined;
  }

  return { kind: 'android', serverClientId };
}
