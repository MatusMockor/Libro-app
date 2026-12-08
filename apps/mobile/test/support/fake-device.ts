import { API_URL, FakeApi } from './fake-api';
import { FakeBrowser } from './fake-browser';
import { InMemorySecureStore } from './in-memory-secure-store';

export const GOOGLE_IOS_CLIENT_ID = '1234-ios.apps.googleusercontent.com';
export const GOOGLE_WEB_CLIENT_ID = '1234-web.apps.googleusercontent.com';
export const GOOGLE_REDIRECT_SCHEME = 'com.googleusercontent.apps.1234-ios';
export const GOOGLE_REDIRECT_URI = `${GOOGLE_REDIRECT_SCHEME}:/oauthredirect`;
export const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';

interface FakeExtra {
  apiUrl: string;
  googleIosClientId?: string;
  googleIosRedirectScheme?: string;
  googleWebClientId?: string;
}

export const fakeSecureStore = new InMemorySecureStore();
export const fakeBrowser = new FakeBrowser();
export const fakeExtra: FakeExtra = {
  apiUrl: API_URL,
  googleIosClientId: GOOGLE_IOS_CLIENT_ID,
  googleIosRedirectScheme: GOOGLE_REDIRECT_SCHEME,
  googleWebClientId: GOOGLE_WEB_CLIENT_ID,
};
export const fakeConstants = {
  executionEnvironment: 'bare',
  expoConfig: {
    name: 'read more',
    slug: 'read-more',
    version: '1.0.0',
    scheme: 'readmore',
    extra: fakeExtra,
  },
};

let currentApi = new FakeApi();

export function fakeApi(): FakeApi {
  return currentApi;
}

export function resetFakeDevice(): void {
  currentApi = new FakeApi();
  globalThis.fetch = currentApi.fetch;
  fakeSecureStore.reset();
  fakeBrowser.reset();
  fakeExtra.googleIosClientId = GOOGLE_IOS_CLIENT_ID;
  fakeExtra.googleIosRedirectScheme = GOOGLE_REDIRECT_SCHEME;
  fakeExtra.googleWebClientId = GOOGLE_WEB_CLIENT_ID;
}
