import type { ExpoConfig } from 'expo/config';
import { googleRedirectScheme, isGoogleClientId } from './src/config/google-client';

const DEVELOPMENT_API_URL = 'http://localhost:3000';
const APP_SCHEME = 'readmore';

type Environment = Readonly<Record<string, string | undefined>>;

export default function appConfig(): ExpoConfig {
  const googleIosClientId = resolveGoogleIosClientId(process.env);

  return {
    name: 'read more',
    slug: 'read-more',
    scheme: appSchemes(googleIosClientId),
    version: '0.1.0',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    plugins: ['expo-router', 'expo-secure-store', 'expo-web-browser'],
    extra: {
      apiUrl: resolveApiUrl(process.env),
      ...(googleIosClientId === undefined ? {} : { googleIosClientId }),
    },
  };
}

export function resolveApiUrl(env: Environment): string {
  const configured = env.EXPO_PUBLIC_API_URL;
  if (!isRelease(env)) {
    return configured ?? DEVELOPMENT_API_URL;
  }

  if (configured === undefined || !isHttpsUrl(configured)) {
    throw new Error('A release build needs EXPO_PUBLIC_API_URL set to an https:// URL.');
  }

  return configured;
}

export function resolveGoogleIosClientId(env: Environment): string | undefined {
  const clientId = env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ?? '';
  if (clientId === '') {
    return undefined;
  }

  if (!isGoogleClientId(clientId)) {
    throw new Error('EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID must end with .apps.googleusercontent.com.');
  }

  return clientId;
}

export function appSchemes(googleIosClientId: string | undefined): string[] {
  if (googleIosClientId === undefined) {
    return [APP_SCHEME];
  }

  return [APP_SCHEME, googleRedirectScheme(googleIosClientId)];
}

function isRelease(env: Environment): boolean {
  if (env.APP_ENV === 'production') {
    return true;
  }

  return env.EAS_BUILD_PROFILE !== undefined && env.EAS_BUILD_PROFILE !== 'development';
}

function isHttpsUrl(value: string): boolean {
  return URL.canParse(value) && new URL(value).protocol === 'https:';
}
