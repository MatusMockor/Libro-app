export const PASSWORD_RESET_TOKEN_GENERATOR = Symbol('PASSWORD_RESET_TOKEN_GENERATOR');

export interface PasswordResetTokenSecret {
  readonly value: string;
  readonly hash: string;
}

export interface PasswordResetTokenGenerator {
  generate(): PasswordResetTokenSecret;
  hashOf(value: string): string;
}
