export type GoogleIdTokenResult =
  | { readonly kind: 'idToken'; readonly idToken: string }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'failed' };

export interface GoogleIdTokenProvider {
  isAvailable(): boolean;
  idTokenFor(nonce: string): Promise<GoogleIdTokenResult>;
}
