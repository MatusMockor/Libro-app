import { describe, expect, it } from '@jest/globals';
import { screen } from 'expo-router/testing-library';
import { bodyOf, issuedSession, networkFailure, problem } from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import { prepareDevice, renderApp, type Device } from '../support/test-app';

async function signIn(email: string, password: string): Promise<void> {
  await renderApp('/sign-in');
  await typeInto('E-mail', email);
  await typeInto('Heslo', password);
  await press('Prihlásiť sa');
}

async function deviceAnsweringLogin(answer: () => Response | Promise<Response>): Promise<Device> {
  const device = await prepareDevice();
  device.api.on('POST', '/v1/auth/login', answer);

  return device;
}

describe('sign in with email', () => {
  it('signs in and shows the tabs', async () => {
    const device = await deviceAnsweringLogin(() =>
      issuedSession({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
    );

    await signIn(' Reader@Example.com ', 'correct horse battery');

    expect(await screen.findByRole('tab', { name: 'Čítať' })).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/auth/login')[0])).toEqual({
      email: 'Reader@Example.com',
      password: 'correct horse battery',
    });
    expect((await device.tokens.read())?.refreshToken).toBe('refresh-1');
  });

  it('shows wrong credentials', async () => {
    const device = await deviceAnsweringLogin(() => problem(401, 'invalid_credentials'));

    await signIn('reader@example.com', 'wrong password');

    expect(await screen.findByText('Nesprávny e-mail alebo heslo.')).toBeTruthy();
    expect(await device.tokens.read()).toBeUndefined();
  });

  it('shows the field errors of a validation problem without the new password rule', async () => {
    await deviceAnsweringLogin(() =>
      problem(400, 'validation_failed', {
        errors: [
          { path: 'email', message: 'Invalid email', code: 'invalid_format' },
          { path: 'password', message: 'Too big', code: 'too_big' },
        ],
      }),
    );

    await signIn('reader@example.com', 'correct horse battery');

    expect(await screen.findByText('Skontroluj vyplnené údaje.')).toBeTruthy();
    expect(screen.getByText('Zadaj platný e-mail.')).toBeTruthy();
    expect(screen.getByText('Skontroluj heslo.')).toBeTruthy();
    expect(screen.queryByText('Heslo môže mať najviac 128 znakov.')).toBeNull();
  });

  it('checks the email before sending anything', async () => {
    const device = await prepareDevice();

    await signIn('reader', '');

    expect(await screen.findByText('Zadaj platný e-mail.')).toBeTruthy();
    expect(screen.getByText('Zadaj heslo.')).toBeTruthy();
    expect(device.api.requests).toHaveLength(0);
  });

  it.each([
    ['too_many_requests', 429, 'Príliš veľa pokusov. Počkaj chvíľu a skús to znova.'],
    ['added_later', 409, 'Niečo sa pokazilo. Skús to znova.'],
    ['constructor', 409, 'Niečo sa pokazilo. Skús to znova.'],
    ['toString', 409, 'Niečo sa pokazilo. Skús to znova.'],
  ])('shows a message for %s', async (code, status, message) => {
    await deviceAnsweringLogin(() => problem(status, code));

    await signIn('reader@example.com', 'correct horse battery');

    expect(await screen.findByText(message)).toBeTruthy();
  });

  it('shows a connection problem', async () => {
    await deviceAnsweringLogin(networkFailure);

    await signIn('reader@example.com', 'correct horse battery');

    expect(
      await screen.findByText('Nepodarilo sa spojiť so serverom. Skontroluj pripojenie.'),
    ).toBeTruthy();
  });

  it('shows a storage problem when the session cannot be saved', async () => {
    const device = await deviceAnsweringLogin(() =>
      issuedSession({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
    );
    device.secureStore.failWrites = true;

    await signIn('reader@example.com', 'correct horse battery');

    expect(
      await screen.findByText(
        'Zariadenie nedovolilo uložiť prihlásenie. Skús to znova alebo reštartuj aplikáciu.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Čítať' })).toBeNull();
  });
});
