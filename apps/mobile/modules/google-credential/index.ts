import { requireOptionalNativeModule } from 'expo';

export type NativeGoogleCredentialResult =
  | { readonly status: 'ok'; readonly idToken: string }
  | { readonly status: 'cancelled' }
  | { readonly status: 'failed'; readonly code: string };

export interface NativeGoogleCredential {
  getIdToken(serverClientId: string, nonce: string): Promise<NativeGoogleCredentialResult>;
}

export function googleCredentialModule(): NativeGoogleCredential | null {
  return requireOptionalNativeModule<NativeGoogleCredential>('GoogleCredential');
}
