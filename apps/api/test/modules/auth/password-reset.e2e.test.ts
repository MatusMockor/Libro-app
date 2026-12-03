import { createHash } from 'node:crypto';
import { ConsoleLogger } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { describe, expect, onTestFinished, vi } from 'vitest';
import type { EmailMessage } from '../../../src/email/email-sender.js';
import type { PasswordResetTokenFactoryMeta } from '../../../src/modules/auth/factories/password-reset-token.factory.js';
import type { PasswordResetTokenEntity as PasswordResetTokenRow } from '../../../src/modules/auth/persistence/password-reset-token.entity.js';

vi.stubEnv('PASSWORD_RESET_URL', 'https://read.example.test/reset?token={token}&lang=sk');

const { integrationTest } = await import('../../support/integration-test.js');
const { CapturingEmailSender } = await import('../../support/capturing-email-sender.js');
const { CapturingLogger } = await import('../../support/capturing-logger.js');
const { ManualTaskScheduler } = await import('../../support/manual-task-scheduler.js');
const { EMAIL_SENDER } = await import('../../../src/email/email-sender.js');
const { TASK_SCHEDULER } = await import('../../../src/modules/auth/application/task-scheduler.js');
const { FACTORY_USER_PASSWORD } =
  await import('../../../src/modules/auth/factories/user.factory.js');
const { PasswordResetTokenEntity } =
  await import('../../../src/modules/auth/persistence/password-reset-token.entity.js');

const REQUEST_ROUTE = '/v1/auth/password-reset';
const CONFIRM_ROUTE = '/v1/auth/password-reset/confirm';
const NEW_PASSWORD = 'a brand new reading password';
const LINK = /https:\/\/read\.example\.test\/reset\?token=([A-Za-z0-9_-]{43})&lang=sk/;

const INVALID_PASSWORD_RESET_TOKEN = {
  type: 'about:blank',
  title: 'Bad Request',
  status: 400,
  detail: 'The password reset link is invalid, expired or already used. Request a new one.',
  instance: CONFIRM_ROUTE,
  code: 'invalid_password_reset_token',
};

const emails = new CapturingEmailSender();
const scheduler = new ManualTaskScheduler();

const test = integrationTest({
  configure: (builder) =>
    builder
      .overrideProvider(EMAIL_SENDER)
      .useValue(emails)
      .overrideProvider(TASK_SCHEDULER)
      .useValue(scheduler),
})
  .extend('outbox', { auto: true }, () => {
    emails.clear();
    scheduler.clear();

    return { emails, scheduler };
  })
  .extend(
    'requestReset',
    ({ http }) =>
      (email: string) =>
        http.post(REQUEST_ROUTE).send({ email }),
  )
  .extend(
    'confirmReset',
    ({ http }) =>
      (token: string, password = NEW_PASSWORD) =>
        http.post(CONFIRM_ROUTE).send({ token, password }),
  )
  .extend(
    'login',
    ({ http }) =>
      (email: string, password: string) =>
        http.post('/v1/auth/login').send({ email, password }),
  );

function tokenOf(message: EmailMessage | undefined): string {
  const token = LINK.exec(message?.text ?? '')?.[1];
  expect(token, 'reset link in the email').toBeDefined();

  return token ?? '';
}

async function deliveredToken(): Promise<string> {
  await scheduler.runNext();

  return tokenOf(emails.sent.at(-1));
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

interface StoredToken {
  readonly tokenHash: string;
  readonly userId: string;
}

function storedTokens(dataSource: DataSource): Promise<StoredToken[]> {
  return dataSource.query<StoredToken[]>(
    'SELECT token_hash AS "tokenHash", user_id AS "userId" FROM auth.password_reset_tokens ORDER BY created_at',
  );
}

describe('POST /v1/auth/password-reset', () => {
  test('answers 202 for an unknown email and sends nothing', async ({
    requestReset,
    dataSource,
  }) => {
    const response = await requestReset('nobody@example.test');

    expect(response.status).toBe(202);
    expect(response.text).toBe('');
    expect(scheduler.delays()).toEqual([]);
    expect(await storedTokens(dataSource)).toEqual([]);
  });

  test('answers 202 for a known email and emails a link after the response', async ({
    requestReset,
    signIn,
    dataSource,
  }) => {
    const user = await signIn({ email: 'ann.reader@example.test' });

    const response = await requestReset('  Ann.Reader@Example.TEST ');
    const sentBeforeDelivery = emails.sent.length;
    const delays = scheduler.delays();
    await scheduler.runNext();
    const [email] = emails.sent;
    const token = tokenOf(email);

    expect(response.status).toBe(202);
    expect(response.text).toBe('');
    expect(sentBeforeDelivery).toBe(0);
    expect(delays).toEqual([0]);
    expect(emails.sent).toHaveLength(1);
    expect(email).toMatchObject({ to: user.email, subject: 'Obnovenie hesla do read more' });
    expect(email?.text).toContain('Odkaz platí 60 minút a dá sa použiť iba raz.');
    expect(email?.html).toContain(
      `<a href="https://read.example.test/reset?token=${token}&amp;lang=sk">`,
    );
    expect(await storedTokens(dataSource)).toEqual([{ tokenHash: sha256(token), userId: user.id }]);
  });

  test('keeps the token valid for one hour from the database clock', async ({
    requestReset,
    signIn,
    dataSource,
  }) => {
    const user = await signIn();

    await requestReset(user.email);
    const [row] = await dataSource.query<{ lifetime: number }[]>(
      `SELECT extract(epoch FROM expires_at - created_at)::int AS lifetime
       FROM auth.password_reset_tokens`,
    );

    expect(row?.lifetime).toBe(3600);
  });

  test('replaces the earlier token of the user', async ({
    requestReset,
    confirmReset,
    signIn,
    dataSource,
  }) => {
    const user = await signIn();
    await requestReset(user.email);
    const earlier = await deliveredToken();

    await requestReset(user.email);
    const later = await deliveredToken();

    expect((await confirmReset(earlier)).body).toStrictEqual(INVALID_PASSWORD_RESET_TOKEN);
    expect(await storedTokens(dataSource)).toEqual([{ tokenHash: sha256(later), userId: user.id }]);
    expect((await confirmReset(later)).status).toBe(204);
  });

  test('removes expired tokens of other users while issuing', async ({
    requestReset,
    signIn,
    factories,
    dataSource,
  }) => {
    const [ann, ben] = [await signIn(), await signIn()];
    await factories
      .get<PasswordResetTokenRow, PasswordResetTokenFactoryMeta>(PasswordResetTokenEntity)
      .setMeta({ userId: ben.id, expiresAt: new Date(Date.now() - 1_000) })
      .save();

    await requestReset(ann.email);

    expect((await storedTokens(dataSource)).map(({ userId }) => userId)).toEqual([ann.id]);
  });

  test('answers 202 and logs only the error code, never the message, when the email cannot be sent', async ({
    app,
    requestReset,
    signIn,
  }) => {
    const logger = new CapturingLogger();
    app.useLogger(logger);
    onTestFinished(() => {
      app.useLogger(new ConsoleLogger());
    });
    const user = await signIn();
    emails.failWith(
      Object.assign(new Error('Message rejected: https://read.example.test/reset?token=x'), {
        code: 'EMESSAGE',
        responseCode: 554,
        command: 'DATA',
        response: '554 rejected https://read.example.test/reset?token=x',
      }),
    );

    const response = await requestReset(user.email);
    await scheduler.runNext();

    expect(response.status).toBe(202);
    expect(logger.warnings).toEqual([
      'Password reset email could not be sent (code=EMESSAGE responseCode=554 command=DATA)',
    ]);
  });

  test('refuses an invalid email with 400 validation_failed', async ({ requestReset }) => {
    const response = await requestReset('not an email');

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'validation_failed',
      errors: [{ path: 'email' }],
    });
  });
});

describe('POST /v1/auth/password-reset/confirm', () => {
  test('sets the new password so only the new one signs in', async ({
    requestReset,
    confirmReset,
    login,
    signIn,
  }) => {
    const user = await signIn();
    await requestReset(user.email);
    const token = await deliveredToken();

    const response = await confirmReset(token);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect((await login(user.email, NEW_PASSWORD)).status).toBe(200);
    expect((await login(user.email, FACTORY_USER_PASSWORD)).status).toBe(401);
  });

  test('applies the registration normalisation to the new password', async ({
    requestReset,
    confirmReset,
    login,
    signIn,
  }) => {
    const user = await signIn();
    await requestReset(user.email);

    await confirmReset(await deliveredToken(), 'ｆｕｌｌｗｉｄｔｈ password');

    expect((await login(user.email, 'fullwidth password')).status).toBe(200);
  });

  test('refuses a used token with 400 invalid_password_reset_token', async ({
    requestReset,
    confirmReset,
    signIn,
  }) => {
    const user = await signIn();
    await requestReset(user.email);
    const token = await deliveredToken();
    await confirmReset(token);

    const reused = await confirmReset(token, 'yet another reading password');

    expect(reused.status).toBe(400);
    expect(reused.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(reused.body).toStrictEqual(INVALID_PASSWORD_RESET_TOKEN);
  });

  test('refuses an expired token and keeps the password', async ({
    requestReset,
    confirmReset,
    login,
    signIn,
    dataSource,
  }) => {
    const user = await signIn();
    await requestReset(user.email);
    const token = await deliveredToken();
    await dataSource.query(
      `UPDATE auth.password_reset_tokens SET expires_at = clock_timestamp() - interval '1 second'`,
    );

    const response = await confirmReset(token);

    expect(response.body).toStrictEqual(INVALID_PASSWORD_RESET_TOKEN);
    expect((await login(user.email, FACTORY_USER_PASSWORD)).status).toBe(200);
  });

  test('refuses an unknown token', async ({ confirmReset }) => {
    const response = await confirmReset('A'.repeat(43));

    expect(response.body).toStrictEqual(INVALID_PASSWORD_RESET_TOKEN);
  });

  test('accepts exactly one of two concurrent confirmations with the same token', async ({
    requestReset,
    confirmReset,
    signIn,
    dataSource,
  }) => {
    const user = await signIn();
    await requestReset(user.email);
    const token = await deliveredToken();

    const responses = await Promise.all([
      confirmReset(token, 'first concurrent password'),
      confirmReset(token, 'second concurrent password'),
    ]);

    expect(responses.map(({ status }) => status).sort()).toEqual([204, 400]);
    expect(await storedTokens(dataSource)).toEqual([]);
  });

  test('ends every sign-in of the user so no refresh token works', async ({
    http,
    requestReset,
    confirmReset,
    signIn,
    login,
  }) => {
    const user = await signIn();
    const other = await signIn();
    const secondSignIn = await login(user.email, FACTORY_USER_PASSWORD);
    const secondRefreshToken = (secondSignIn.body as { refreshToken: string }).refreshToken;
    await requestReset(user.email);

    await confirmReset(await deliveredToken());
    const refreshes = await Promise.all(
      [user.refreshToken, secondRefreshToken, other.refreshToken].map((refreshToken) =>
        http.post('/v1/auth/refresh').send({ refreshToken }),
      ),
    );

    expect(refreshes.map(({ status }) => status)).toEqual([401, 401, 200]);
  });

  test('sets a first password for an account created by a provider sign-in', async ({
    requestReset,
    confirmReset,
    login,
    signIn,
  }) => {
    const user = await signIn({ withoutPassword: true });
    await requestReset(user.email);

    const response = await confirmReset(await deliveredToken());

    expect(response.status).toBe(204);
    expect((await login(user.email, NEW_PASSWORD)).status).toBe(200);
  });

  test.for([
    { name: 'a token that is not 43 base64url characters', token: 'too-short', path: 'token' },
    {
      name: 'a token with characters outside base64url',
      token: `${'A'.repeat(42)}=`,
      path: 'token',
    },
  ])('refuses $name with 400 validation_failed', async ({ token, path }, { confirmReset }) => {
    const response = await confirmReset(token);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: 'validation_failed', errors: [{ path }] });
  });

  test('refuses a password shorter than 10 characters and keeps the token', async ({
    requestReset,
    confirmReset,
    signIn,
  }) => {
    const user = await signIn();
    await requestReset(user.email);
    const token = await deliveredToken();

    const weak = await confirmReset(token, 'short');

    expect(weak.status).toBe(400);
    expect(weak.body).toMatchObject({
      code: 'validation_failed',
      errors: [{ path: 'password', code: 'too_small' }],
    });
    expect((await confirmReset(token)).status).toBe(204);
  });
});
