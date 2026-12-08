import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor } from 'expo-router/testing-library';
import { Platform } from 'react-native';
import { bodyOf, issuedSession, json, noContent } from '../support/fake-api';
import { GOOGLE_WEB_CLIENT_ID } from '../support/fake-device';
import { fakeGoogleCredential } from '../support/fake-google-credential';
import { press } from '../support/screen-actions';
import { prepareDevice, renderApp, type Device, type DeviceOptions } from '../support/test-app';

async function androidDevice(options: DeviceOptions = {}): Promise<Device> {
  const device = await prepareDevice(options);
  device.api.on('POST', '/v1/auth/google/nonce', () =>
    json(201, { nonce: 'server-nonce', expiresIn: 600 }),
  );

  return device;
}

beforeEach(() => {
  jest.replaceProperty(Platform, 'OS', 'android');
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('Google sign-in on Android', () => {
  it('signs in with the ID token Credential Manager issued for the server nonce', async () => {
    const device = await androidDevice();
    device.api.on('POST', '/v1/auth/google', () =>
      issuedSession({ accessToken: 'access-1', refreshToken: 'refresh-1' }),
    );
    await renderApp();

    await press('Pokračovať cez Google');

    expect(await screen.findByRole('tab', { name: 'Čítať' })).toBeTruthy();
    expect(fakeGoogleCredential.requests).toEqual([
      { serverClientId: GOOGLE_WEB_CLIENT_ID, nonce: 'server-nonce' },
    ]);
    expect(device.api.requestsTo('POST', '/v1/auth/google')[0]?.headers.get('X-Platform')).toBe(
      'android',
    );
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/auth/google')[0])).toEqual({
      idToken: 'google-id-token',
    });
    expect(device.browser.opened).toHaveLength(0);
  });

  it('stays quiet when the reader dismisses the account picker', async () => {
    const device = await androidDevice();
    fakeGoogleCredential.answer = { status: 'cancelled' };
    await renderApp();

    await press('Pokračovať cez Google');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Pokračovať cez Google' })).toBeEnabled();
    });
    expect(fakeGoogleCredential.requests).toHaveLength(1);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(device.api.requestsTo('POST', '/v1/auth/google')).toHaveLength(0);
  });

  it('hides the button without the native module', async () => {
    await prepareDevice();
    fakeGoogleCredential.uninstall();
    await renderApp();

    expect(await screen.findByText('Vytvoriť účet')).toBeTruthy();
    expect(screen.queryByText('Pokračovať cez Google')).toBeNull();
  });

  it('hides the button without the web client id', async () => {
    await prepareDevice({ googleConfigured: false });
    await renderApp();

    expect(await screen.findByText('Vytvoriť účet')).toBeTruthy();
    expect(screen.queryByText('Pokračovať cez Google')).toBeNull();
  });

  it('confirms the account deletion with a fresh Google sign-in', async () => {
    const device = await androidDevice({ signedIn: true });
    device.api.on('POST', '/v1/me/deletion', () => noContent());
    await renderApp('/delete-account');

    await press('Potvrdiť cez Google a zmazať');

    expect(await screen.findByText('Vytvoriť účet')).toBeTruthy();
    expect(fakeGoogleCredential.requests).toEqual([
      { serverClientId: GOOGLE_WEB_CLIENT_ID, nonce: 'server-nonce' },
    ]);
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/me/deletion')[0])).toEqual({
      provider: 'google',
      idToken: 'google-id-token',
    });
  });
});
