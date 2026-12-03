import { createHash, randomBytes } from 'node:crypto';
import { setSeederFactory, type FactoryCallback } from 'typeorm-extension';
import {
  PASSWORD_RESET_TOKEN_BYTES,
  PASSWORD_RESET_TOKEN_LIFETIME_SECONDS,
} from '../domain/password-reset-token.js';
import { PasswordResetTokenEntity } from '../persistence/password-reset-token.entity.js';

export interface PasswordResetTokenFactoryMeta {
  userId?: string;
  token?: string;
  expiresAt?: Date;
}

const MILLISECONDS_PER_SECOND = 1_000;

export function createPasswordResetTokenFactory(): FactoryCallback<
  PasswordResetTokenEntity,
  PasswordResetTokenFactoryMeta
> {
  return (meta) => {
    const token = meta?.token ?? randomBytes(PASSWORD_RESET_TOKEN_BYTES).toString('base64url');

    return Object.assign(new PasswordResetTokenEntity(), {
      tokenHash: createHash('sha256').update(token).digest('hex'),
      userId: meta?.userId,
      expiresAt:
        meta?.expiresAt ??
        new Date(Date.now() + PASSWORD_RESET_TOKEN_LIFETIME_SECONDS * MILLISECONDS_PER_SECOND),
    });
  };
}

export default setSeederFactory(PasswordResetTokenEntity, createPasswordResetTokenFactory());
