import { createHash, randomBytes } from 'node:crypto';
import { setSeederFactory, type FactoryCallback } from 'typeorm-extension';
import { REFRESH_TOKEN_BYTES } from '../domain/refresh-token.js';
import { sessionExpiry } from '../domain/session.js';
import { RefreshTokenEntity } from '../persistence/refresh-token.entity.js';
import { SessionEntity } from '../persistence/session.entity.js';

export interface SessionFactoryMeta {
  userId?: string;
  expiresAt?: Date;
  revokedAt?: Date | null;
  refreshTokens?: number;
}

const DEFAULT_REFRESH_TOKENS = 1;

function refreshToken(): RefreshTokenEntity {
  const token = randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');

  return Object.assign(new RefreshTokenEntity(), {
    tokenHash: createHash('sha256').update(token).digest('hex'),
    revokedAt: null,
  });
}

export function createSessionFactory(): FactoryCallback<SessionEntity, SessionFactoryMeta> {
  return (meta) =>
    Object.assign(new SessionEntity(), {
      userId: meta?.userId,
      expiresAt: meta?.expiresAt ?? sessionExpiry(new Date()),
      revokedAt: meta?.revokedAt ?? null,
      refreshTokens: Array.from(
        { length: meta?.refreshTokens ?? DEFAULT_REFRESH_TOKENS },
        refreshToken,
      ),
    });
}

export default setSeederFactory(SessionEntity, createSessionFactory());
