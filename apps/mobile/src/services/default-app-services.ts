import { SecureStoreTokenStore } from '../api';
import { ExpoGoogleIdTokenProvider } from '../auth/google/expo-google-id-token-provider';
import { appEnvironment } from '../config/app-environment';
import { ExpoLocalFiles } from '../media/expo-local-files';
import { ExpoPhotoPicker } from '../media/expo-photo-picker';
import { createAppServices, type AppServices } from './app-services';

export function defaultAppServices(): AppServices {
  const environment = appEnvironment();

  return createAppServices({
    baseUrl: environment.apiUrl,
    appClient: environment.appClient,
    tokenStore: new SecureStoreTokenStore(),
    googleIdTokens: new ExpoGoogleIdTokenProvider(environment.googleClient),
    photoPicker: new ExpoPhotoPicker(),
    localFiles: new ExpoLocalFiles(),
  });
}
