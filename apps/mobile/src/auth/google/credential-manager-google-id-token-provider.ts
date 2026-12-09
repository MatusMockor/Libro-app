import type {
  NativeGoogleCredential,
  NativeGoogleCredentialResult,
} from '../../../modules/google-credential';
import type { AndroidGoogleClient } from '../../config/google-client';
import type { GoogleIdTokenProvider, GoogleIdTokenResult } from './google-id-token-provider';

const CANCELLED: GoogleIdTokenResult = { kind: 'cancelled' };
const FAILED: GoogleIdTokenResult = { kind: 'failed' };

export class CredentialManagerGoogleIdTokenProvider implements GoogleIdTokenProvider {
  private readonly client: AndroidGoogleClient | undefined;
  private readonly credentials: NativeGoogleCredential | null;

  constructor(client: AndroidGoogleClient | undefined, credentials: NativeGoogleCredential | null) {
    this.client = client;
    this.credentials = credentials;
  }

  isAvailable(): boolean {
    return this.client !== undefined && this.credentials !== null;
  }

  async idTokenFor(nonce: string): Promise<GoogleIdTokenResult> {
    if (this.client === undefined || this.credentials === null) {
      return FAILED;
    }

    try {
      return idTokenResultOf(await this.credentials.getIdToken(this.client.serverClientId, nonce));
    } catch {
      return FAILED;
    }
  }
}

function idTokenResultOf(result: NativeGoogleCredentialResult): GoogleIdTokenResult {
  if (result.status === 'cancelled') {
    return CANCELLED;
  }

  if (result.status !== 'ok' || typeof result.idToken !== 'string' || result.idToken === '') {
    return FAILED;
  }

  return { kind: 'idToken', idToken: result.idToken };
}
