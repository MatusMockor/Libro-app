import type { AuthApi } from '../auth-api';
import type { GoogleAuthentication } from '../auth-services';
import { clientProblem, failed, succeeded, type Outcome } from '../outcome';
import type { SignInAttempts } from '../session-ports';
import type { GoogleIdTokenProvider, GoogleIdTokenResult } from './google-id-token-provider';

export const GOOGLE_SIGN_IN_CANCELLED = 'google_sign_in_cancelled';
export const GOOGLE_SIGN_IN_FAILED = 'google_sign_in_failed';

export interface FreshGoogleIdTokens {
  isAvailable(): boolean;
  freshIdToken(): Promise<Outcome<string>>;
}

export class GoogleAuth implements GoogleAuthentication, FreshGoogleIdTokens {
  private readonly api: Pick<AuthApi, 'googleNonce' | 'googleSignIn'>;
  private readonly provider: GoogleIdTokenProvider;
  private readonly attempts: SignInAttempts;

  constructor(
    api: Pick<AuthApi, 'googleNonce' | 'googleSignIn'>,
    provider: GoogleIdTokenProvider,
    attempts: SignInAttempts,
  ) {
    this.api = api;
    this.provider = provider;
    this.attempts = attempts;
  }

  isAvailable(): boolean {
    return this.provider.isAvailable();
  }

  async signIn(): Promise<Outcome<void>> {
    const attempt = this.attempts.begin();
    const idToken = await this.freshIdToken();
    if (!idToken.ok) {
      return idToken;
    }

    const session = await this.api.googleSignIn(idToken.value);
    if (!session.ok) {
      return session;
    }

    return attempt.complete(session.value);
  }

  async freshIdToken(): Promise<Outcome<string>> {
    const nonce = await this.api.googleNonce();
    if (!nonce.ok) {
      return nonce;
    }

    return idTokenOutcome(await this.provider.idTokenFor(nonce.value));
  }
}

function idTokenOutcome(result: GoogleIdTokenResult): Outcome<string> {
  if (result.kind === 'idToken') {
    return succeeded(result.idToken);
  }

  if (result.kind === 'cancelled') {
    return failed(clientProblem(GOOGLE_SIGN_IN_CANCELLED));
  }

  return failed(clientProblem(GOOGLE_SIGN_IN_FAILED));
}
