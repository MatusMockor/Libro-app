import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { appClientOf, type AppClient } from '../api/app-client';
import { googleClientIdFor } from './google-client';

export interface AppEnvironment {
  readonly apiUrl: string;
  readonly appClient: AppClient | undefined;
  readonly googleClientId: string | undefined;
}

export function appEnvironment(): AppEnvironment {
  const config = Constants.expoConfig;
  const apiUrl: unknown = config?.extra?.apiUrl;
  if (typeof apiUrl !== 'string' || config?.version === undefined) {
    throw new Error('The app config must define version and extra.apiUrl (see app.config.ts).');
  }

  const appClient = appClientOf(Platform.OS, config.version);

  return {
    apiUrl,
    appClient,
    googleClientId: googleClientIdFor(appClient, config.extra?.googleIosClientId),
  };
}
