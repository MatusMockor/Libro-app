import type { components } from '@libro/contracts';
import type { ApiClient } from '../api';
import { settle, type Outcome } from './outcome';

export type IssuedSession = components['schemas']['AuthSession'];

export type AccountDeletionConfirmation = components['schemas']['AccountDeletionRequest'];

export interface Credentials {
  readonly email: string;
  readonly password: string;
}

export interface SessionRenewalApi {
  refresh(refreshToken: string): Promise<Outcome<IssuedSession>>;
  logout(refreshToken: string): Promise<Outcome<void>>;
}

export interface AuthApi extends SessionRenewalApi {
  register(credentials: Credentials): Promise<Outcome<IssuedSession>>;
  login(credentials: Credentials): Promise<Outcome<IssuedSession>>;
  googleNonce(): Promise<Outcome<string>>;
  googleSignIn(idToken: string): Promise<Outcome<IssuedSession>>;
  requestPasswordReset(email: string): Promise<Outcome<void>>;
  confirmPasswordReset(token: string, password: string): Promise<Outcome<void>>;
}

export interface AccountApi {
  deleteAccount(confirmation: AccountDeletionConfirmation): Promise<Outcome<void>>;
}

export class HttpAuthApi implements AuthApi {
  private readonly client: ApiClient;

  constructor(publicClient: ApiClient) {
    this.client = publicClient;
  }

  register(credentials: Credentials): Promise<Outcome<IssuedSession>> {
    return settle(() => this.client.POST('/v1/auth/register', { body: { ...credentials } }));
  }

  login(credentials: Credentials): Promise<Outcome<IssuedSession>> {
    return settle(() => this.client.POST('/v1/auth/login', { body: { ...credentials } }));
  }

  refresh(refreshToken: string): Promise<Outcome<IssuedSession>> {
    return settle(() => this.client.POST('/v1/auth/refresh', { body: { refreshToken } }));
  }

  logout(refreshToken: string): Promise<Outcome<void>> {
    return settle(() => this.client.POST('/v1/auth/logout', { body: { refreshToken } }));
  }

  async googleNonce(): Promise<Outcome<string>> {
    const outcome = await settle(() => this.client.POST('/v1/auth/google/nonce'));
    if (!outcome.ok) {
      return outcome;
    }

    return { ok: true, value: outcome.value.nonce };
  }

  googleSignIn(idToken: string): Promise<Outcome<IssuedSession>> {
    return settle(() => this.client.POST('/v1/auth/google', { body: { idToken } }));
  }

  requestPasswordReset(email: string): Promise<Outcome<void>> {
    return settle(() => this.client.POST('/v1/auth/password-reset', { body: { email } }));
  }

  confirmPasswordReset(token: string, password: string): Promise<Outcome<void>> {
    return settle(() =>
      this.client.POST('/v1/auth/password-reset/confirm', { body: { token, password } }),
    );
  }
}

export class HttpAccountApi implements AccountApi {
  private readonly client: ApiClient;

  constructor(authenticatedClient: ApiClient) {
    this.client = authenticatedClient;
  }

  deleteAccount(confirmation: AccountDeletionConfirmation): Promise<Outcome<void>> {
    return settle(() => this.client.POST('/v1/me/deletion', { body: confirmation }));
  }
}
