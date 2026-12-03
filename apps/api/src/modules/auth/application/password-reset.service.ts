import { Inject, Injectable } from '@nestjs/common';
import { normaliseEmail } from '../domain/email.js';
import { normalisePassword } from '../domain/password.js';
import { PASSWORD_RESET_TOKEN_LIFETIME_SECONDS } from '../domain/password-reset-token.js';
import { InvalidPasswordResetTokenException } from './invalid-password-reset-token.exception.js';
import { PASSWORD_HASHER, type PasswordHasher } from './password-hasher.js';
import { PasswordResetMailer } from './password-reset-mailer.js';
import {
  PASSWORD_RESET_TOKEN_GENERATOR,
  type PasswordResetTokenGenerator,
} from './password-reset-token-generator.js';
import {
  PASSWORD_RESET_TOKEN_REPOSITORY,
  type PasswordResetTokenRepository,
} from './password-reset-token-repository.js';

@Injectable()
export class PasswordResetService {
  constructor(
    @Inject(PASSWORD_RESET_TOKEN_REPOSITORY) private readonly tokens: PasswordResetTokenRepository,
    @Inject(PASSWORD_RESET_TOKEN_GENERATOR) private readonly generator: PasswordResetTokenGenerator,
    @Inject(PASSWORD_HASHER) private readonly passwords: PasswordHasher,
    private readonly mailer: PasswordResetMailer,
  ) {}

  async request(email: string): Promise<void> {
    const recipient = normaliseEmail(email);
    const token = this.generator.generate();
    const issued = await this.tokens.issue({
      email: recipient,
      hash: token.hash,
      lifetimeSeconds: PASSWORD_RESET_TOKEN_LIFETIME_SECONDS,
    });
    if (!issued) {
      return;
    }

    this.mailer.scheduleFor(recipient, token.value);
  }

  async confirm(token: string, password: string): Promise<void> {
    const passwordHash = await this.passwords.hash(normalisePassword(password));
    const reset = await this.tokens.reset({
      tokenHash: this.generator.hashOf(token),
      passwordHash,
    });
    if (!reset) {
      throw new InvalidPasswordResetTokenException();
    }
  }
}
