import type { MessageKey } from '../i18n';
import type { Credentials } from './auth-api';
import type { FieldMessages } from './problem-messages';

export const MIN_PASSWORD_LENGTH = 10;
export const MAX_PASSWORD_LENGTH = 128;

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function newPasswordProblem(password: string): MessageKey | undefined {
  const length = Array.from(password.normalize('NFKC')).length;
  if (length < MIN_PASSWORD_LENGTH) {
    return 'auth.errors.passwordTooShort';
  }

  if (length > MAX_PASSWORD_LENGTH) {
    return 'auth.errors.passwordTooLong';
  }

  return undefined;
}

export function currentPasswordProblem(password: string): MessageKey | undefined {
  if (password === '') {
    return 'auth.errors.passwordRequired';
  }

  return undefined;
}

export function emailProblem(email: string): MessageKey | undefined {
  if (!EMAIL_SHAPE.test(email.trim())) {
    return 'auth.errors.emailInvalid';
  }

  return undefined;
}

export function signInProblems(credentials: Credentials): FieldMessages {
  return fieldMessages({
    email: emailProblem(credentials.email),
    password: currentPasswordProblem(credentials.password),
  });
}

export function registrationProblems(credentials: Credentials): FieldMessages {
  return fieldMessages({
    email: emailProblem(credentials.email),
    password: newPasswordProblem(credentials.password),
  });
}

export function hasProblems(fields: FieldMessages): boolean {
  return Object.keys(fields).length > 0;
}

function fieldMessages(
  candidates: Readonly<Record<keyof FieldMessages, MessageKey | undefined>>,
): FieldMessages {
  return Object.fromEntries(Object.entries(candidates).filter((entry) => entry[1] !== undefined));
}
