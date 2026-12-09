import { extractExpoPathFromURL } from 'expo-router/build/fork/extractPathFromURL';
import { renderRouter } from 'expo-router/testing-library';
import { SecureStoreTokenStore, type SessionTokens } from '../../src/api';
import { ExpoGoogleIdTokenProvider } from '../../src/auth/google/expo-google-id-token-provider';
import { ExpoLocalFiles } from '../../src/media/expo-local-files';
import { ExpoPhotoPicker } from '../../src/media/expo-photo-picker';
import { createAppServices, type AppServices } from '../../src/services/app-services';
import { API_URL, FakeApi, json } from './fake-api';
import {
  fakeApi,
  fakeBrowser,
  fakeExtra,
  fakeSecureStore,
  GOOGLE_TOKEN_ENDPOINT,
} from './fake-device';
import type { FakeBrowser } from './fake-browser';
import { InMemorySecureStore } from './in-memory-secure-store';
import { ManualClock } from './manual-clock';

export interface SessionApp {
  readonly services: AppServices;
  readonly api: FakeApi;
  readonly clock: ManualClock;
  readonly secureStore: InMemorySecureStore;
  readonly tokens: SecureStoreTokenStore;
}

export function sessionApp(secureStore = new InMemorySecureStore()): SessionApp {
  const api = new FakeApi();
  const clock = new ManualClock();
  const tokens = new SecureStoreTokenStore(secureStore);
  const services = createAppServices({
    baseUrl: API_URL,
    appClient: { version: '1.0.0', platform: 'ios' },
    tokenStore: tokens,
    googleIdTokens: new ExpoGoogleIdTokenProvider(undefined),
    clock,
    fetch: api.fetch,
    photoPicker: new ExpoPhotoPicker(),
    localFiles: new ExpoLocalFiles(),
  });

  return { services, api, clock, secureStore, tokens };
}

export interface Device {
  readonly api: FakeApi;
  readonly browser: FakeBrowser;
  readonly secureStore: InMemorySecureStore;
  readonly tokens: SecureStoreTokenStore;
}

export interface DeviceOptions {
  readonly signedIn?: boolean;
  readonly googleConfigured?: boolean;
}

export const STORED_TOKENS = { accessToken: 'stored-access', refreshToken: 'stored-refresh' };

export async function prepareDevice(options: DeviceOptions = {}): Promise<Device> {
  const tokens = new SecureStoreTokenStore();
  if (options.signedIn === true) {
    await tokens.save(storedTokens());
  }

  if (options.googleConfigured === false) {
    delete fakeExtra.googleIosClientId;
    delete fakeExtra.googleWebClientId;
  }

  return { api: fakeApi(), browser: fakeBrowser, secureStore: fakeSecureStore, tokens };
}

export function googleIssuesIdToken(api: FakeApi, idToken = 'google-id-token'): void {
  api.on('POST', GOOGLE_TOKEN_ENDPOINT, () =>
    json(200, {
      access_token: 'google-access-token',
      id_token: idToken,
      token_type: 'Bearer',
      expires_in: 3599,
      scope: 'openid email profile',
    }),
  );
}

export function renderApp(initialUrl?: string) {
  return renderRouter('./src/app', initialUrl === undefined ? {} : { initialUrl });
}

export function launchFromLink(url: string) {
  return renderRouter('./src/app', { initialUrl: `/${extractExpoPathFromURL([], url)}` });
}

function storedTokens(): SessionTokens {
  return { ...STORED_TOKENS, accessTokenExpiresAt: Date.now() + 900_000 };
}
