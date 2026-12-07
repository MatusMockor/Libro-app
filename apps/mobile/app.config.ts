import type { ExpoConfig } from 'expo/config';

const DEVELOPMENT_API_URL = 'http://localhost:3000';

type Environment = Readonly<Record<string, string | undefined>>;

export default function appConfig(): ExpoConfig {
  return {
    name: 'read more',
    slug: 'read-more',
    scheme: 'readmore',
    version: '0.1.0',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    plugins: ['expo-router', 'expo-secure-store'],
    extra: {
      apiUrl: resolveApiUrl(process.env),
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

function isRelease(env: Environment): boolean {
  if (env.APP_ENV === 'production') {
    return true;
  }

  return env.EAS_BUILD_PROFILE !== undefined && env.EAS_BUILD_PROFILE !== 'development';
}

function isHttpsUrl(value: string): boolean {
  return URL.canParse(value) && new URL(value).protocol === 'https:';
}
