import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DEADLOCK_RETRY_ATTEMPTS, retryOnDeadlock } from '../../../database/deadlock.js';
import type {
  NewPasswordResetToken,
  PasswordReset,
  PasswordResetTokenRepository,
} from '../application/password-reset-token-repository.js';
import { PasswordResetTokenEntity } from './password-reset-token.entity.js';

const EXPIRED_TOKENS_REMOVED_PER_ISSUE = 100;

const LOCK_USER_BY_EMAIL = `
  SELECT id AS "userId" FROM auth.users WHERE email = $1 FOR NO KEY UPDATE
`;

const REPLACE_TOKEN_AND_REMOVE_EXPIRED = `
  WITH expired AS (
    DELETE FROM auth.password_reset_tokens
    WHERE token_hash IN (
      SELECT token_hash FROM auth.password_reset_tokens
      WHERE expires_at <= clock_timestamp()
      ORDER BY expires_at
      LIMIT $4
      FOR UPDATE SKIP LOCKED
    )
  ),
  previous AS (
    DELETE FROM auth.password_reset_tokens WHERE user_id = $2::uuid
  )
  INSERT INTO auth.password_reset_tokens (token_hash, user_id, expires_at)
  SELECT $1, $2::uuid, clock_timestamp() + make_interval(secs => $3::int)
  WHERE $2::uuid IS NOT NULL
`;

const LOCK_USER_OF_TOKEN = `
  SELECT account.id AS "userId"
  FROM auth.password_reset_tokens AS token
  JOIN auth.users AS account ON account.id = token.user_id
  WHERE token.token_hash = $1
  FOR NO KEY UPDATE OF account
`;

const CONSUME_UNEXPIRED_TOKEN = `
  DELETE FROM auth.password_reset_tokens
  WHERE token_hash = $1 AND user_id = $2 AND expires_at > clock_timestamp()
  RETURNING token_hash
`;

const SET_PASSWORD_AND_END_SESSIONS = `
  WITH other_tokens AS (
    DELETE FROM auth.password_reset_tokens WHERE user_id = $1
  ),
  ended_sessions AS (
    UPDATE auth.sessions SET revoked_at = clock_timestamp()
    WHERE user_id = $1 AND revoked_at IS NULL
  )
  UPDATE auth.users SET password_hash = $2 WHERE id = $1
`;

type DeleteResult<TRow> = [TRow[], number];

@Injectable()
export class TypeOrmPasswordResetTokenRepository implements PasswordResetTokenRepository {
  constructor(
    @InjectRepository(PasswordResetTokenEntity)
    private readonly tokens: Repository<PasswordResetTokenEntity>,
  ) {}

  issue({ email, hash, lifetimeSeconds }: NewPasswordResetToken): Promise<boolean> {
    return retryOnDeadlock(DEADLOCK_RETRY_ATTEMPTS, () =>
      this.tokens.manager.transaction(async (manager) => {
        const [account] = await manager.query<{ userId: string }[]>(LOCK_USER_BY_EMAIL, [email]);
        await manager.query(REPLACE_TOKEN_AND_REMOVE_EXPIRED, [
          hash,
          account?.userId ?? null,
          lifetimeSeconds,
          EXPIRED_TOKENS_REMOVED_PER_ISSUE,
        ]);

        return account !== undefined;
      }),
    );
  }

  reset({ tokenHash, passwordHash }: PasswordReset): Promise<boolean> {
    return this.tokens.manager.transaction(async (manager) => {
      const [account] = await manager.query<{ userId: string }[]>(LOCK_USER_OF_TOKEN, [tokenHash]);
      if (!account) {
        return false;
      }

      const [, consumed] = await manager.query<DeleteResult<{ token_hash: string }>>(
        CONSUME_UNEXPIRED_TOKEN,
        [tokenHash, account.userId],
      );
      if (consumed !== 1) {
        return false;
      }

      await manager.query(SET_PASSWORD_AND_END_SESSIONS, [account.userId, passwordHash]);
      return true;
    });
  }
}
