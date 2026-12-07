import {
  AuthRequest,
  exchangeCodeAsync,
  makeRedirectUri,
  ResponseType,
  type AuthSessionResult,
} from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { googleRedirectScheme } from '../../config/google-client';
import type { GoogleIdTokenProvider, GoogleIdTokenResult } from './google-id-token-provider';

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_DISCOVERY = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
};

const GOOGLE_SCOPES = ['openid', 'email', 'profile'];

const CANCELLED: GoogleIdTokenResult = { kind: 'cancelled' };
const FAILED: GoogleIdTokenResult = { kind: 'failed' };

export class ExpoGoogleIdTokenProvider implements GoogleIdTokenProvider {
  private readonly clientId: string | undefined;

  constructor(clientId: string | undefined) {
    this.clientId = clientId;
  }

  isAvailable(): boolean {
    return this.clientId !== undefined;
  }

  async idTokenFor(nonce: string): Promise<GoogleIdTokenResult> {
    if (this.clientId === undefined) {
      return FAILED;
    }

    try {
      return await this.signIn(this.clientId, nonce);
    } catch {
      return FAILED;
    }
  }

  private async signIn(clientId: string, nonce: string): Promise<GoogleIdTokenResult> {
    const redirectUri = makeRedirectUri({
      native: `${googleRedirectScheme(clientId)}:/oauthredirect`,
    });
    const request = new AuthRequest({
      clientId,
      redirectUri,
      scopes: GOOGLE_SCOPES,
      responseType: ResponseType.Code,
      usePKCE: true,
      extraParams: { nonce },
    });
    const result = await request.promptAsync(GOOGLE_DISCOVERY);
    const code = authorizationCodeOf(result);
    if (code === undefined || request.codeVerifier === undefined) {
      return result.type === 'error' || result.type === 'success' ? FAILED : CANCELLED;
    }

    const tokens = await exchangeCodeAsync(
      { clientId, code, redirectUri, extraParams: { code_verifier: request.codeVerifier } },
      GOOGLE_DISCOVERY,
    );
    if (tokens.idToken === undefined) {
      return FAILED;
    }

    return { kind: 'idToken', idToken: tokens.idToken };
  }
}

function authorizationCodeOf(result: AuthSessionResult): string | undefined {
  if (result.type !== 'success') {
    return undefined;
  }

  return result.params.code;
}
