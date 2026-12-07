import { describe, expect, it } from '@jest/globals';
import { screen, waitFor } from 'expo-router/testing-library';
import { bodyOf, issuedSession, json, problem } from '../support/fake-api';
import { press } from '../support/screen-actions';
import { googleIssuesIdToken, prepareDevice, renderApp, type Device } from '../support/test-app';

async function googleDevice(): Promise<Device> {
  const device = await prepareDevice();
  device.api.on('POST', '/v1/auth/google/nonce', () =>
    json(201, { nonce: 'server-nonce', expiresIn: 600 }),
  );
  googleIssuesIdToken(device.api);

  return device;
}

describe('sign in with Google', () => {
  it('passes the server nonce to Google and signs in with the ID token', async () => {
    const device = await googleDevice();
    device.api.on('POST', '/v1/auth/google', () =>
      issuedSession({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
    );
    await renderApp();

    await press('Pokračovať cez Google');

    expect(await screen.findByRole('tab', { name: 'Čítať' })).toBeTruthy();
    expect(device.browser.opened[0]?.url.searchParams.get('nonce')).toBe('server-nonce');
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/auth/google')[0])).toEqual({
      idToken: 'google-id-token',
    });
  });

  it.each([
    ['identity_conflict', 409, 'Tento účet je už prepojený s iným Google účtom.'],
    [
      'email_account_exists',
      409,
      'S týmto e-mailom už účet existuje. Prihlás sa e-mailom a heslom.',
    ],
    [
      'identity_email_not_verified',
      403,
      'Google zatiaľ neoveril tvoj e-mail. Over ho v Google účte a skús to znova.',
    ],
    ['identity_provider_unavailable', 503, 'Google je teraz nedostupný. Skús to o chvíľu.'],
  ])('shows %s', async (code, status, message) => {
    const device = await googleDevice();
    device.api.on('POST', '/v1/auth/google', () => problem(status, code));
    await renderApp();

    await press('Pokračovať cez Google');

    expect(await screen.findByText(message)).toBeTruthy();
    expect(await device.tokens.read()).toBeUndefined();
  });

  it('shows when Google sign-in is not set up on the server', async () => {
    const device = await prepareDevice();
    device.api.on('POST', '/v1/auth/google/nonce', () =>
      problem(503, 'identity_provider_not_configured'),
    );
    await renderApp();

    await press('Pokračovať cez Google');

    expect(await screen.findByText('Prihlásenie cez Google teraz nie je dostupné.')).toBeTruthy();
    expect(device.browser.opened).toHaveLength(0);
  });

  it('stays quiet when the reader cancels', async () => {
    const device = await googleDevice();
    device.browser.answer = 'cancel';
    await renderApp();

    await press('Pokračovať cez Google');

    await waitFor(() => {
      expect(device.browser.opened).toHaveLength(1);
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(device.api.requestsTo('POST', '/v1/auth/google')).toHaveLength(0);
  });

  it('hides the button when Google is not configured in the app', async () => {
    await prepareDevice({ googleConfigured: false });
    await renderApp();

    expect(await screen.findByText('Vytvoriť účet')).toBeTruthy();
    expect(screen.queryByText('Pokračovať cez Google')).toBeNull();
  });
});
