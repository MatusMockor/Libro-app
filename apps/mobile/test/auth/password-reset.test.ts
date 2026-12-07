import { describe, expect, it } from '@jest/globals';
import { issuedSession, noContent } from '../support/fake-api';
import { sessionApp } from '../support/test-app';

const RESET_TOKEN = 'Qx7_-aB3cD4eF5gH6iJ7kL8mN9oP0qR1sT2uV3wX4yZ';

const CREDENTIALS = { email: 'reader@example.com', password: 'correct horse battery' };

describe('password reset', () => {
  it('ends the local session once the reset is confirmed', async () => {
    const app = sessionApp();
    app.api
      .on('POST', '/v1/auth/login', () =>
        issuedSession({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
      )
      .on('POST', '/v1/auth/password-reset/confirm', () => noContent());
    await app.services.session.restore();
    await app.services.emailAuth.signIn(CREDENTIALS);

    const outcome = await app.services.passwordRecovery.complete(RESET_TOKEN, 'a new password');

    expect(outcome).toEqual({ ok: true, value: { localSignOut: 'done' } });
    expect(app.services.session.status.get()).toBe('signedOut');
    expect(await app.tokens.read()).toBeUndefined();
  });

  it('keeps a sign-in made while the reset was confirmed and says the sign-out was skipped', async () => {
    const app = sessionApp();
    let confirm: (response: Response) => void = () => undefined;
    app.api
      .on(
        'POST',
        '/v1/auth/password-reset/confirm',
        () => new Promise((resolve) => (confirm = resolve)),
      )
      .on('POST', '/v1/auth/login', () =>
        issuedSession({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
      );
    await app.services.session.restore();

    const reset = app.services.passwordRecovery.complete(RESET_TOKEN, 'a new password');
    await app.services.emailAuth.signIn(CREDENTIALS);
    confirm(noContent());

    expect(await reset).toEqual({ ok: true, value: { localSignOut: 'skipped' } });
    expect(app.services.session.status.get()).toBe('signedIn');
    expect((await app.tokens.read())?.refreshToken).toBe('refresh-1');
  });
});
