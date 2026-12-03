import { randomUUID } from 'node:crypto';
import { describe, expect, vi } from 'vitest';

vi.stubEnv('AUTH_RATE_LIMIT_MAX', '2');
vi.stubEnv('AUTH_RATE_LIMIT_WINDOW_SECONDS', '60');
vi.stubEnv('TRUST_PROXY', '');

const { integrationTest } = await import('../../support/integration-test.js');

const test = integrationTest();

describe('report rate limit', () => {
  test('answers 429 too_many_requests with Retry-After once a client exceeds the limit', async ({
    http,
    signIn,
  }) => {
    const { authorization } = await signIn();
    const report = () =>
      http
        .post('/v1/reports')
        .set('Authorization', authorization)
        .send({ targetType: 'user', targetId: randomUUID(), reason: 'spam' });

    const allowed = [await report(), await report()];
    const limited = await report();

    expect(allowed.map(({ status }) => status)).toEqual([404, 404]);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    expect((limited.body as { code: string }).code).toBe('too_many_requests');
  });
});
