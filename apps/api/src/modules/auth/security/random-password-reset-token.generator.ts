import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import type {
  PasswordResetTokenGenerator,
  PasswordResetTokenSecret,
} from '../application/password-reset-token-generator.js';
import { PASSWORD_RESET_TOKEN_BYTES } from '../domain/password-reset-token.js';

@Injectable()
export class RandomPasswordResetTokenGenerator implements PasswordResetTokenGenerator {
  generate(): PasswordResetTokenSecret {
    const value = randomBytes(PASSWORD_RESET_TOKEN_BYTES).toString('base64url');

    return { value, hash: this.hashOf(value) };
  }

  hashOf(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
}
