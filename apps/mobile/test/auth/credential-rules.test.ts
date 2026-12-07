import { describe, expect, it } from '@jest/globals';
import {
  emailProblem,
  newPasswordProblem,
  registrationProblems,
} from '../../src/auth/credential-rules';

describe('credential rules', () => {
  it('counts password length in code points after NFKC', () => {
    expect(newPasswordProblem('a'.repeat(9))).toBe('auth.errors.passwordTooShort');
    expect(newPasswordProblem('a'.repeat(10))).toBeUndefined();
    expect(newPasswordProblem('📚'.repeat(10))).toBeUndefined();
    expect(newPasswordProblem('📚'.repeat(9))).toBe('auth.errors.passwordTooShort');
    expect(newPasswordProblem('ﬀ'.repeat(5))).toBeUndefined();
    expect(newPasswordProblem('a'.repeat(128))).toBeUndefined();
    expect(newPasswordProblem('a'.repeat(129))).toBe('auth.errors.passwordTooLong');
  });

  it('accepts an email with surrounding spaces and refuses one without a domain', () => {
    expect(emailProblem('  reader@example.com ')).toBeUndefined();
    expect(emailProblem('reader@example')).toBe('auth.errors.emailInvalid');
    expect(emailProblem('reader')).toBe('auth.errors.emailInvalid');
  });

  it('reports only the fields with a problem', () => {
    expect(registrationProblems({ email: 'reader@example.com', password: 'short' })).toEqual({
      password: 'auth.errors.passwordTooShort',
    });
  });
});
