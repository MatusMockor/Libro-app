import { SecureStoreTokenStore } from '../api';
import { googleIdTokenProviderFor } from '../auth/google/google-id-token-providers';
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
    googleIdTokens: googleIdTokenProviderFor(environment.googleClient),
    photoPicker: new ExpoPhotoPicker(),
    localFiles: new ExpoLocalFiles(),
  });
}
