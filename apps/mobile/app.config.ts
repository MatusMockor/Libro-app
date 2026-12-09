import type { ExpoConfig } from 'expo/config';

const DEVELOPMENT_API_URL = 'http://localhost:3000';
const APP_SCHEME = 'readmore';
const PHOTOS_PERMISSION =
  'read more otvorí tvoje fotky, len keď si vyberáš profilovú fotku alebo pridávaš fotku knihy k recenzii.';
const GOOGLE_CLIENT_ID_SUFFIX = '.apps.googleusercontent.com';
const GOOGLE_REDIRECT_SCHEME_PREFIX = 'com.googleusercontent.apps.';
const ANDROID_PACKAGE = 'sk.libro.readmore';

type Environment = Readonly<Record<string, string | undefined>>;

export default function appConfig(): ExpoConfig {
  return appConfigFor(process.env);
}

export function appConfigFor(env: Environment): ExpoConfig {
  const googleIosClientId = resolveGoogleIosClientId(env);
  const googleWebClientId = resolveGoogleWebClientId(env);

  return {
    name: 'read more',
    slug: 'read-more',
    scheme: appSchemes(googleIosClientId),
    version: '0.1.0',
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    android: { package: ANDROID_PACKAGE },
    plugins: [
      'expo-router',
      'expo-secure-store',
      'expo-web-browser',
      [
        'expo-image-picker',
        {
          photosPermission: PHOTOS_PERMISSION,
          cameraPermission: false,
          microphonePermission: false,
        },
      ],
    ],
    extra: {
      apiUrl: resolveApiUrl(env),
      ...(googleIosClientId === undefined
        ? {}
        : { googleIosClientId, googleIosRedirectScheme: googleRedirectScheme(googleIosClientId) }),
      ...(googleWebClientId === undefined ? {} : { googleWebClientId }),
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
  return googleClientIdOf(env, 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID');
}

export function resolveGoogleWebClientId(env: Environment): string | undefined {
  return googleClientIdOf(env, 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
}

export function appSchemes(googleIosClientId: string | undefined): string[] {
  if (googleIosClientId === undefined) {
    return [APP_SCHEME];
  }

  return [APP_SCHEME, googleRedirectScheme(googleIosClientId)];
}

function googleClientIdOf(env: Environment, key: string): string | undefined {
  const clientId = env[key]?.trim() ?? '';
  if (clientId === '') {
    return undefined;
  }

  if (!isGoogleClientId(clientId)) {
    throw new Error(`${key} must end with .apps.googleusercontent.com.`);
  }

  return clientId;
}

function googleRedirectScheme(clientId: string): string {
  return `${GOOGLE_REDIRECT_SCHEME_PREFIX}${clientId.slice(0, -GOOGLE_CLIENT_ID_SUFFIX.length)}`;
}

function isGoogleClientId(value: string): boolean {
  return value.endsWith(GOOGLE_CLIENT_ID_SUFFIX) && value.length > GOOGLE_CLIENT_ID_SUFFIX.length;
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
