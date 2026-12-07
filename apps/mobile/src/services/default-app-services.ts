import { SecureStoreTokenStore } from '../api';
import { ExpoGoogleIdTokenProvider } from '../auth/google/expo-google-id-token-provider';
import { appEnvironment } from '../config/app-environment';
import { ExpoPhotoLibrary } from '../reading/expo-photo-library';
import { createAppServices, type AppServices } from './app-services';

export function defaultAppServices(): AppServices {
  const environment = appEnvironment();

  return createAppServices({
    baseUrl: environment.apiUrl,
    appClient: environment.appClient,
    tokenStore: new SecureStoreTokenStore(),
    googleIdTokens: new ExpoGoogleIdTokenProvider(environment.googleClient),
    photoLibrary: new ExpoPhotoLibrary(),
  });
}
