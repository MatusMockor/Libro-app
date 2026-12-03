export const PASSWORD_RESET_TOKEN_REPOSITORY = Symbol('PASSWORD_RESET_TOKEN_REPOSITORY');

export interface NewPasswordResetToken {
  readonly email: string;
  readonly hash: string;
  readonly lifetimeSeconds: number;
}

export interface PasswordReset {
  readonly tokenHash: string;
  readonly passwordHash: string;
}

export interface PasswordResetTokenRepository {
  issue(token: NewPasswordResetToken): Promise<boolean>;
  reset(reset: PasswordReset): Promise<boolean>;
}
