import { googleCredentialModule } from '../../../modules/google-credential';
import type { GoogleClient } from '../../config/google-client';
import { CredentialManagerGoogleIdTokenProvider } from './credential-manager-google-id-token-provider';
import { ExpoGoogleIdTokenProvider } from './expo-google-id-token-provider';
import type { GoogleIdTokenProvider, GoogleIdTokenResult } from './google-id-token-provider';

const UNAVAILABLE: GoogleIdTokenProvider = {
  isAvailable: () => false,
  idTokenFor: (): Promise<GoogleIdTokenResult> => Promise.resolve({ kind: 'failed' }),
};

export function googleIdTokenProviderFor(client: GoogleClient | undefined): GoogleIdTokenProvider {
  if (client?.kind === 'android') {
    return new CredentialManagerGoogleIdTokenProvider(client, googleCredentialModule());
  }

  if (client?.kind === 'ios') {
    return new ExpoGoogleIdTokenProvider(client);
  }

  return UNAVAILABLE;
}
