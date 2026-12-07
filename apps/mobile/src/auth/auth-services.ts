import type { Credentials } from './auth-api';
import type { ReadableValue } from './observable-value';
import type { Outcome } from './outcome';

export type AuthStatus = 'restoring' | 'signedIn' | 'signedOut';

export interface SessionControl {
  readonly status: ReadableValue<AuthStatus>;
  readonly signOutUnfinished: ReadableValue<boolean>;
  restore(): Promise<void>;
  signOut(): Promise<Outcome<void>>;
  retrySignOut(): Promise<Outcome<void>>;
}

export interface EmailAuthentication {
  register(credentials: Credentials): Promise<Outcome<void>>;
  signIn(credentials: Credentials): Promise<Outcome<void>>;
}

export interface GoogleAuthentication {
  isAvailable(): boolean;
  signIn(): Promise<Outcome<void>>;
}

export type LocalSignOut = 'done' | 'failed' | 'skipped';

export interface PasswordResetCompletion {
  readonly localSignOut: LocalSignOut;
}

export interface PasswordRecovery {
  request(email: string): Promise<Outcome<void>>;
  complete(token: string, password: string): Promise<Outcome<PasswordResetCompletion>>;
}

export interface AccountRemoval {
  canConfirmWithGoogle(): boolean;
  confirmWithPassword(password: string): Promise<Outcome<void>>;
  confirmWithGoogle(): Promise<Outcome<void>>;
}
