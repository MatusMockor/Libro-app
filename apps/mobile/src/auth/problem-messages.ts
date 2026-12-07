import { APP_UPDATE_REQUIRED, SESSION_CHANGED, type ApiProblem } from '../api';
import type { MessageKey } from '../i18n';
import { GOOGLE_SIGN_IN_CANCELLED } from './google/google-auth';
import { SIGN_IN_SUPERSEDED } from './session-manager';

export type FormField = 'email' | 'password';

export type PasswordPolicy = 'current' | 'new';

export type FieldMessages = Readonly<Partial<Record<FormField, MessageKey>>>;

const SILENT_PROBLEMS: ReadonlySet<string> = new Set([
  GOOGLE_SIGN_IN_CANCELLED,
  APP_UPDATE_REQUIRED,
  SESSION_CHANGED,
  SIGN_IN_SUPERSEDED,
]);

const PROBLEM_MESSAGES: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['invalid_credentials', 'auth.errors.invalidCredentials'],
  ['email_already_registered', 'auth.errors.emailAlreadyRegistered'],
  ['email_account_exists', 'auth.errors.emailAccountExists'],
  ['identity_conflict', 'auth.errors.identityConflict'],
  ['identity_email_not_verified', 'auth.errors.identityEmailNotVerified'],
  ['identity_not_linked', 'auth.errors.identityNotLinked'],
  ['invalid_identity_token', 'auth.errors.googleFailed'],
  ['google_sign_in_failed', 'auth.errors.googleFailed'],
  ['identity_provider_not_configured', 'auth.errors.googleNotConfigured'],
  ['identity_provider_unavailable', 'auth.errors.googleUnavailable'],
  ['invalid_password_reset_token', 'auth.errors.invalidPasswordResetToken'],
  ['too_many_requests', 'auth.errors.tooManyRequests'],
  ['validation_failed', 'auth.errors.validationFailed'],
  ['network_unavailable', 'auth.errors.network'],
  ['storage_unavailable', 'auth.errors.storageUnavailable'],
]);

const NEW_PASSWORD_MESSAGES: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['too_small', 'auth.errors.passwordTooShort'],
  ['too_big', 'auth.errors.passwordTooLong'],
]);

export function messageOf(problem: ApiProblem): MessageKey | undefined {
  if (SILENT_PROBLEMS.has(problem.code)) {
    return undefined;
  }

  if (problem.code === 'validation_failed' && problem.errors.some(isTokenError)) {
    return 'auth.errors.invalidPasswordResetToken';
  }

  return PROBLEM_MESSAGES.get(problem.code) ?? 'auth.errors.unexpected';
}

export function fieldMessagesOf(problem: ApiProblem, policy: PasswordPolicy): FieldMessages {
  if (problem.code !== 'validation_failed') {
    return {};
  }

  return Object.fromEntries(
    problem.errors.flatMap((error) => {
      if (error.path === 'email') {
        return [['email', 'auth.errors.emailInvalid']];
      }

      if (error.path === 'password') {
        return [['password', passwordMessage(error.code, policy)]];
      }

      return [];
    }),
  );
}

function passwordMessage(code: string, policy: PasswordPolicy): MessageKey {
  if (policy === 'current') {
    return 'auth.errors.passwordInvalid';
  }

  return NEW_PASSWORD_MESSAGES.get(code) ?? 'auth.errors.passwordLength';
}

function isTokenError(error: { readonly path: string }): boolean {
  return error.path === 'token';
}
