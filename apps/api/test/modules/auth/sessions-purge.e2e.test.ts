import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import type { DataSource } from 'typeorm';
import { describe, expect, onTestFinished } from 'vitest';
import { purgeEndedSessions } from '../../../src/cli/sessions-purge.js';
import { SESSION_PURGE_BATCH_SIZE } from '../../../src/modules/auth/application/session-purge-batch-size.js';
import type { SessionFactoryMeta } from '../../../src/modules/auth/factories/session.factory.js';
import type { AuthSessionResponse } from '../../../src/modules/auth/http/auth-session.response.js';
import { SESSIONS_PURGE, type SessionsPurge } from '../../../src/modules/auth/index.js';
import { SessionEntity } from '../../../src/modules/auth/persistence/session.entity.js';
import { UserEntity } from '../../../src/modules/auth/persistence/user.entity.js';
import { integrationTest } from '../../support/integration-test.js';
import { lockSession } from '../../support/session-lock.js';

const BATCH_SIZE = 2;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1_000;

const API_ROOT = resolve(import.meta.dirname, '../../..');

const CLI_TIMEOUT_MS = 60_000;

const CLI_TEST_TIMEOUT_MS = 120_000;

const execute = promisify(execFile);

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * MILLISECONDS_PER_DAY);
}

function daysAhead(days: number): Date {
  return new Date(Date.now() + days * MILLISECONDS_PER_DAY);
}

interface StoredSession {
  readonly id: string;
  readonly tokens: number;
}

async function storedSessions(dataSource: DataSource): Promise<StoredSession[]> {
  return dataSource.query<StoredSession[]>(
    `SELECT session.id, count(token.id)::int AS tokens
     FROM auth.sessions AS session
     LEFT JOIN auth.refresh_tokens AS token ON token.session_id = session.id
     GROUP BY session.id
     ORDER BY session.id`,
  );
}

async function storedTokenCount(dataSource: DataSource): Promise<number> {
  const [row] = await dataSource.query<{ tokens: number }[]>(
    'SELECT count(*)::int AS tokens FROM auth.refresh_tokens',
  );

  return row?.tokens ?? 0;
}

function idsOf(sessions: readonly { readonly id: string }[]): string[] {
  return sessions.map(({ id }) => id).sort();
}

const test = integrationTest({
  configure: (builder) => builder.overrideProvider(SESSION_PURGE_BATCH_SIZE).useValue(BATCH_SIZE),
})
  .extend('purge', ({ app }) => app.get<SessionsPurge>(SESSIONS_PURGE))
  .extend('session', ({ factories }) => async (meta: SessionFactoryMeta) => {
    const user = await factories.get(UserEntity).save();

    return factories
      .get<SessionEntity, SessionFactoryMeta>(SessionEntity)
      .setMeta({ userId: user.id, ...meta })
      .save();
  });

describe('purging ended sessions', () => {
  test('deletes expired sessions with their refresh tokens', async ({
    purge,
    session,
    dataSource,
  }) => {
    const active = await session({ refreshTokens: 2 });
    await session({ expiresAt: daysAgo(1), refreshTokens: 3 });
    await session({ expiresAt: new Date(Date.now() - 1_000) });

    const report = await purge.purgeEnded();

    expect(report).toEqual({ expired: 2, revoked: 0 });
    expect(await storedSessions(dataSource)).toEqual([{ id: active.id, tokens: 2 }]);
    expect(await storedTokenCount(dataSource)).toBe(2);
  });

  test('deletes sessions revoked longer ago than the retention and keeps recently revoked ones', async ({
    purge,
    session,
    dataSource,
  }) => {
    await session({ revokedAt: daysAgo(8), refreshTokens: 2 });
    await session({ revokedAt: daysAgo(30) });
    const recent = await session({ revokedAt: daysAgo(6) });
    const justRevoked = await session({ revokedAt: new Date() });

    const report = await purge.purgeEnded();

    expect(report).toEqual({ expired: 0, revoked: 2 });
    expect(idsOf(await storedSessions(dataSource))).toEqual(idsOf([recent, justRevoked]));
  });

  test('keeps an active session, whose refresh token still works after the purge', async ({
    purge,
    session,
    signIn,
    http,
    dataSource,
  }) => {
    const user = await signIn();
    await session({ expiresAt: daysAgo(2) });
    await session({ revokedAt: daysAgo(10), expiresAt: daysAhead(5) });

    const report = await purge.purgeEnded();
    const response = await http.post('/v1/auth/refresh').send({ refreshToken: user.refreshToken });

    expect(report).toEqual({ expired: 1, revoked: 1 });
    expect(response.status).toBe(200);
    expect((response.body as AuthSessionResponse).user.id).toBe(user.id);
    expect(await storedSessions(dataSource)).toEqual([
      { id: expect.any(String) as string, tokens: 2 },
    ]);
  });

  test('deletes more sessions than one batch holds', async ({ purge, session, dataSource }) => {
    const kept = await session({});
    for (let made = 0; made < BATCH_SIZE * 2 + 1; made += 1) {
      await session({ expiresAt: daysAgo(made + 1) });
    }
    for (let made = 0; made < BATCH_SIZE * 2; made += 1) {
      await session({ revokedAt: daysAgo(made + 8) });
    }

    const report = await purge.purgeEnded();

    expect(report).toEqual({ expired: BATCH_SIZE * 2 + 1, revoked: BATCH_SIZE * 2 });
    expect(idsOf(await storedSessions(dataSource))).toEqual([kept.id]);
  });

  test('deletes nothing more when run again', async ({ purge, session, dataSource }) => {
    const kept = await session({ revokedAt: daysAgo(1) });
    await session({ expiresAt: daysAgo(1) });
    await session({ revokedAt: daysAgo(9) });

    const first = await purge.purgeEnded();
    const second = await purge.purgeEnded();

    expect(first).toEqual({ expired: 1, revoked: 1 });
    expect(second).toEqual({ expired: 0, revoked: 0 });
    expect(idsOf(await storedSessions(dataSource))).toEqual([kept.id]);
  });

  test('skips an expired session locked by a running request instead of waiting for it', async ({
    purge,
    session,
    dataSource,
  }) => {
    const locked = await session({ expiresAt: daysAgo(1) });
    await session({ expiresAt: daysAgo(1) });
    const lock = await lockSession(dataSource, locked.id);
    onTestFinished(() => lock.commit());

    const report = await purge.purgeEnded();

    expect(report).toEqual({ expired: 1, revoked: 0 });
    expect(idsOf(await storedSessions(dataSource))).toEqual([locked.id]);
  });
});

describe('the purge command', () => {
  test('reports the deleted sessions', async ({ purge, session }) => {
    await session({ expiresAt: daysAgo(1) });
    await session({ revokedAt: daysAgo(8) });
    await session({ revokedAt: daysAgo(9) });

    const result = await purgeEndedSessions(purge);

    expect(result).toEqual({
      exitCode: 0,
      message: 'Deleted 1 expired and 2 long revoked sessions with their refresh tokens',
    });
  });

  test(
    'runs as a CLI against the database',
    { timeout: CLI_TEST_TIMEOUT_MS },
    async ({ session, dataSource }) => {
      const kept = await session({});
      await session({ expiresAt: daysAgo(1) });

      const { stdout, stderr } = await execute(
        'node',
        ['--import', '@oxc-node/core/register', 'src/cli/purge-sessions.ts'],
        { cwd: API_ROOT, env: process.env, timeout: CLI_TIMEOUT_MS },
      );

      expect(`${stdout}${stderr}`).toContain(
        'Deleted 1 expired and 0 long revoked sessions with their refresh tokens',
      );
      expect(idsOf(await storedSessions(dataSource))).toEqual([kept.id]);
    },
  );
});
