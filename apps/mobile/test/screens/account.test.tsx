import { describe, expect, it } from '@jest/globals';
import { screen, waitFor } from 'expo-router/testing-library';
import { bearerOf, bodyOf, json, networkFailure, noContent, problem } from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import {
  googleIssuesIdToken,
  prepareDevice,
  renderApp,
  STORED_TOKENS,
  type Device,
} from '../support/test-app';

async function googleConfirmingDevice(): Promise<Device> {
  const device = await prepareDevice({ signedIn: true });
  device.api.on('POST', '/v1/auth/google/nonce', () =>
    json(201, { nonce: 'server-nonce', expiresIn: 600 }),
  );
  googleIssuesIdToken(device.api);

  return device;
}

describe('settings', () => {
  it('signs out locally even when the logout request fails', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('POST', '/v1/auth/logout', networkFailure);
    await renderApp('/settings');

    await press('Odhlásiť sa');

    expect(await screen.findByText('Vytvoriť účet')).toBeTruthy();
    expect(await device.tokens.read()).toBeUndefined();
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/auth/logout')[0])).toEqual({
      refreshToken: STORED_TOKENS.refreshToken,
    });
  });

  it('offers to finish a sign-out that failed on the device and the server', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('POST', '/v1/auth/logout', networkFailure, networkFailure, () => noContent());
    await renderApp('/settings');
    device.secureStore.failWrites = true;
    device.secureStore.failDeletes = true;

    await press('Odhlásiť sa');

    expect(
      await screen.findByText(
        'Odhlásenie sa na tomto zariadení nedokončilo. Po reštarte aplikácie by prihlásenie mohlo ostať platné.',
      ),
    ).toBeTruthy();

    await press('Dokončiť odhlásenie');

    expect(
      await screen.findByText('Odhlásenie sa stále nepodarilo dokončiť. Skús to znova o chvíľu.'),
    ).toBeTruthy();

    device.secureStore.failWrites = false;
    device.secureStore.failDeletes = false;
    await press('Dokončiť odhlásenie');

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Dokončiť odhlásenie' })).toBeNull();
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(device.secureStore.entries.size).toBe(0);
    const logouts = device.api.requestsTo('POST', '/v1/auth/logout');
    expect(logouts).toHaveLength(3);
    expect(await bodyOf(logouts[2])).toEqual({ refreshToken: STORED_TOKENS.refreshToken });
  });

  it('shows an unfinished sign-out on the sign-in screen the reader moved to meanwhile', async () => {
    const device = await prepareDevice({ signedIn: true });
    let answerLogout: (response: Response) => void = () => undefined;
    device.api.on(
      'POST',
      '/v1/auth/logout',
      () => new Promise((resolve) => (answerLogout = resolve)),
      () => noContent(),
    );
    await renderApp('/settings');
    device.secureStore.failWrites = true;
    device.secureStore.failDeletes = true;

    await press('Odhlásiť sa');
    await press('Mám účet, prihlásiť sa');
    expect(await screen.findByRole('header', { name: 'Prihlásenie' })).toBeTruthy();
    answerLogout(problem(503, 'service_unavailable'));

    expect(
      await screen.findByText(
        'Odhlásenie sa na tomto zariadení nedokončilo. Po reštarte aplikácie by prihlásenie mohlo ostať platné.',
      ),
    ).toBeTruthy();

    device.secureStore.failWrites = false;
    device.secureStore.failDeletes = false;
    await press('Dokončiť odhlásenie');

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Dokončiť odhlásenie' })).toBeNull();
    });
    expect(screen.getByRole('header', { name: 'Prihlásenie' })).toBeTruthy();
    expect(device.secureStore.entries.size).toBe(0);
    expect(device.api.requestsTo('POST', '/v1/auth/logout')).toHaveLength(2);
  });

  it('opens from the profile tab', async () => {
    await prepareDevice({ signedIn: true });
    await renderApp('/profile');

    await press('Nastavenia');

    expect(await screen.findByRole('button', { name: 'Odhlásiť sa' })).toBeTruthy();
  });
});

describe('account deletion', () => {
  it('deletes the account with the password and signs out', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('POST', '/v1/me/deletion', () => noContent());
    await renderApp('/settings');

    await press('Zmazať účet');
    await typeInto('Heslo', 'correct horse battery');
    await press('Zmazať účet natrvalo');

    expect(await screen.findByText('Vytvoriť účet')).toBeTruthy();
    const [deletion] = device.api.requestsTo('POST', '/v1/me/deletion');
    expect(bearerOf(deletion)).toBe(`Bearer ${STORED_TOKENS.accessToken}`);
    expect(await bodyOf(deletion)).toEqual({ password: 'correct horse battery' });
    expect(await device.tokens.read()).toBeUndefined();
    expect(device.api.requestsTo('POST', '/v1/auth/logout')).toHaveLength(0);
  });

  it('keeps the account on a wrong password', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('POST', '/v1/me/deletion', () => problem(401, 'invalid_credentials'));
    await renderApp('/delete-account');

    await typeInto('Heslo', 'wrong password');
    await press('Zmazať účet natrvalo');

    expect(await screen.findByText('Nesprávny e-mail alebo heslo.')).toBeTruthy();
    expect((await device.tokens.read())?.refreshToken).toBe(STORED_TOKENS.refreshToken);
  });

  it('does not show the new password rule for a rejected confirmation', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('POST', '/v1/me/deletion', () =>
      problem(400, 'validation_failed', {
        errors: [{ path: 'password', message: 'Too big', code: 'too_big' }],
      }),
    );
    await renderApp('/delete-account');

    await typeInto('Heslo', 'x'.repeat(200));
    await press('Zmazať účet natrvalo');

    expect(await screen.findByText('Skontroluj heslo.')).toBeTruthy();
    expect(screen.queryByText('Heslo môže mať najviac 128 znakov.')).toBeNull();
  });

  it('deletes the account after a fresh Google sign-in', async () => {
    const device = await googleConfirmingDevice();
    device.api.on('POST', '/v1/me/deletion', () => noContent());
    await renderApp('/delete-account');

    await press('Potvrdiť cez Google a zmazať');

    expect(await screen.findByText('Vytvoriť účet')).toBeTruthy();
    expect(device.browser.opened[0]?.url.searchParams.get('nonce')).toBe('server-nonce');
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/me/deletion')[0])).toEqual({
      provider: 'google',
      idToken: 'google-id-token',
    });
    expect(await device.tokens.read()).toBeUndefined();
  });

  it('shows a Google account that is not linked', async () => {
    const device = await googleConfirmingDevice();
    device.api.on('POST', '/v1/me/deletion', () => problem(401, 'identity_not_linked'));
    await renderApp('/delete-account');

    await press('Potvrdiť cez Google a zmazať');

    expect(
      await screen.findByText('Tento Google účet nie je prepojený s tvojím účtom.'),
    ).toBeTruthy();
    expect((await device.tokens.read())?.refreshToken).toBe(STORED_TOKENS.refreshToken);
  });

  it('offers only the password without Google in the app', async () => {
    await prepareDevice({ signedIn: true, googleConfigured: false });
    await renderApp('/delete-account');

    expect(await screen.findByRole('button', { name: 'Zmazať účet natrvalo' })).toBeTruthy();
    expect(screen.queryByText('Potvrdiť cez Google a zmazať')).toBeNull();
  });
});
