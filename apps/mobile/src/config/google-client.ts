import type { AppClient } from '../api/app-client';

const GOOGLE_CLIENT_ID_SUFFIX = '.apps.googleusercontent.com';
const GOOGLE_REDIRECT_SCHEME_PREFIX = 'com.googleusercontent.apps.';

export function googleRedirectScheme(clientId: string): string {
  return `${GOOGLE_REDIRECT_SCHEME_PREFIX}${clientId.slice(0, -GOOGLE_CLIENT_ID_SUFFIX.length)}`;
}

export function isGoogleClientId(value: string): boolean {
  return value.endsWith(GOOGLE_CLIENT_ID_SUFFIX) && value.length > GOOGLE_CLIENT_ID_SUFFIX.length;
}

export function googleClientIdFor(
  appClient: AppClient | undefined,
  iosClientId: unknown,
): string | undefined {
  if (appClient?.platform !== 'ios' || typeof iosClientId !== 'string') {
    return undefined;
  }

  return iosClientId;
}
