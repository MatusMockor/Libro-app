import { createHash } from 'node:crypto';
import { setSeederFactory, type FactoryCallback } from 'typeorm-extension';
import { RefreshTokenEntity } from '../persistence/refresh-token.entity.js';
import { SessionEntity } from '../persistence/session.entity.js';

export interface SessionFactoryMeta {
  userId?: string;
  expiresAt?: Date;
  revokedAt?: Date | null;
  refreshTokens?: number;
}

const FIRST_SERIAL = 1;

const DEFAULT_REFRESH_TOKENS = 1;

const SAMPLE_EXPIRES_AT = '2100-01-01T00:00:00.000Z';

export function createSessionFactory(): FactoryCallback<SessionEntity, SessionFactoryMeta> {
  let serial = FIRST_SERIAL;

  return (meta) => sampleSession(serial++, meta ?? {});
}

export default setSeederFactory(SessionEntity, createSessionFactory());

function sampleSession(serial: number, meta: SessionFactoryMeta): SessionEntity {
  return Object.assign(new SessionEntity(), {
    userId: meta.userId,
    expiresAt: meta.expiresAt ?? new Date(SAMPLE_EXPIRES_AT),
    revokedAt: meta.revokedAt ?? null,
    refreshTokens: Array.from(
      { length: meta.refreshTokens ?? DEFAULT_REFRESH_TOKENS },
      (_, index) => sampleRefreshToken(serial, index),
    ),
  });
}

function sampleRefreshToken(serial: number, index: number): RefreshTokenEntity {
  return Object.assign(new RefreshTokenEntity(), {
    tokenHash: createHash('sha256')
      .update(`session-${String(serial)}/refresh-token-${String(index)}`)
      .digest('hex'),
    revokedAt: null,
  });
}
