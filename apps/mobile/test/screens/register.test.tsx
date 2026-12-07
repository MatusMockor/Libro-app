import { describe, expect, it } from '@jest/globals';
import { screen } from 'expo-router/testing-library';
import { bodyOf, issuedSession, problem } from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';

async function register(email: string, password: string): Promise<void> {
  await renderApp();
  await press('Vytvoriť účet');
  await typeInto('E-mail', email);
  await typeInto('Heslo', password);
  await press('Vytvoriť účet');
}

describe('register with email', () => {
  it('creates the account and shows the tabs', async () => {
    const device = await prepareDevice();
    device.api.on('POST', '/v1/auth/register', () =>
      issuedSession({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
    );

    await register('reader@example.com', 'correct horse battery');

    expect(await screen.findByRole('tab', { name: 'Čítať' })).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/auth/register')[0])).toEqual({
      email: 'reader@example.com',
      password: 'correct horse battery',
    });
  });

  it('shows a taken email', async () => {
    const device = await prepareDevice();
    device.api.on('POST', '/v1/auth/register', () => problem(409, 'email_already_registered'));

    await register('reader@example.com', 'correct horse battery');

    expect(
      await screen.findByText(
        'S týmto e-mailom už účet existuje. Prihlás sa alebo si obnov heslo.',
      ),
    ).toBeTruthy();
  });

  it('shows the new password rule of a validation problem', async () => {
    const device = await prepareDevice();
    device.api.on('POST', '/v1/auth/register', () =>
      problem(400, 'validation_failed', {
        errors: [{ path: 'password', message: 'Too big', code: 'too_big' }],
      }),
    );

    await register('reader@example.com', 'correct horse battery');

    expect(await screen.findByText('Heslo môže mať najviac 128 znakov.')).toBeTruthy();
  });

  it('refuses a short password before sending anything', async () => {
    const device = await prepareDevice();

    await register('reader@example.com', 'too short');

    expect(await screen.findByText('Heslo musí mať aspoň 10 znakov.')).toBeTruthy();
    expect(device.api.requests).toHaveLength(0);
  });
});
