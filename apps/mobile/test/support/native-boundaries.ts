import { beforeEach, jest } from '@jest/globals';
import { resetFakeDevice } from './fake-device';
import { sha256 as mockSha256 } from './sha256';

type FakeDevice = typeof import('./fake-device');

function mockDevice(): FakeDevice {
  return jest.requireActual<FakeDevice>('./fake-device');
}

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: mockDevice().fakeConstants,
  ExecutionEnvironment: { Bare: 'bare', Standalone: 'standalone', StoreClient: 'storeClient' },
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: (key: string) => mockDevice().fakeSecureStore.getItemAsync(key),
  setItemAsync: (key: string, value: string) =>
    mockDevice().fakeSecureStore.setItemAsync(key, value),
  deleteItemAsync: (key: string) => mockDevice().fakeSecureStore.deleteItemAsync(key),
}));

jest.mock('expo-web-browser', () => ({
  openAuthSessionAsync: (url: string, redirectUri: string) =>
    mockDevice().fakeBrowser.openAuthSession(url, redirectUri),
  maybeCompleteAuthSession: () => ({ type: 'failed', message: 'Not on web' }),
}));

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  CryptoEncoding: { HEX: 'hex', BASE64: 'base64' },
  getRandomValues: (values: Uint8Array<ArrayBuffer>) => crypto.getRandomValues(values),
  digestStringAsync: (_algorithm: string, data: string, options: { encoding: 'hex' | 'base64' }) =>
    mockSha256(data, options.encoding),
}));

beforeEach(() => {
  resetFakeDevice();
});

type FakePhotoPicker = typeof import('./fake-image-picker');

function mockPhotoPicker(): FakePhotoPicker {
  return jest.requireActual<FakePhotoPicker>('./fake-image-picker');
}

jest.mock('expo-image-picker', () => ({
  UIImagePickerPreferredAssetRepresentationMode: {
    Automatic: 'automatic',
    Compatible: 'compatible',
    Current: 'current',
  },
  launchImageLibraryAsync: (options: unknown) => mockPhotoPicker().fakeImagePicker.launch(options),
}));

jest.mock('expo-file-system', () => ({
  File: mockPhotoPicker().FakePhotoFile,
}));

beforeEach(() => {
  mockPhotoPicker().fakeImagePicker.reset();
});
