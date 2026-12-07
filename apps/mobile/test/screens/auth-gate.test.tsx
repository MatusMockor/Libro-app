import { describe, expect, it } from '@jest/globals';
import { screen } from 'expo-router/testing-library';
import { problem } from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';

describe('auth gate', () => {
  it('shows the welcome screen to a signed-out reader', async () => {
    await prepareDevice();
    await renderApp();

    expect(await screen.findByText('Vytvoriť účet')).toBeTruthy();
    expect(screen).toHavePathname('/welcome');
    expect(screen.queryByRole('tab', { name: 'Čítať' })).toBeNull();
  });

  it('shows the tabs to a reader with a stored session', async () => {
    await prepareDevice({ signedIn: true });
    await renderApp();

    expect(await screen.findByRole('tab', { name: 'Čítať' })).toBeTruthy();
    expect(screen.queryByText('Vytvoriť účet')).toBeNull();
  });

  it('keeps a signed-out reader out of the tabs', async () => {
    await prepareDevice();
    await renderApp('/read');

    expect(await screen.findByText('Vytvoriť účet')).toBeTruthy();
    expect(screen.queryByText('Začať čítanie')).toBeNull();
  });

  it('keeps a signed-in reader out of the auth screens', async () => {
    await prepareDevice({ signedIn: true });
    await renderApp('/sign-in');

    expect(await screen.findByRole('tab', { name: 'Čítať' })).toBeTruthy();
    expect(screen.queryByText('Prihlásenie')).toBeNull();
  });

  it('shows the update screen when the api requires a newer app', async () => {
    const device = await prepareDevice();
    device.api.on('POST', '/v1/auth/login', () => problem(426, 'app_update_required'));
    await renderApp('/sign-in');

    await typeInto('E-mail', 'reader@example.com');
    await typeInto('Heslo', 'correct horse battery');
    await press('Prihlásiť sa');

    expect(await screen.findByText('Aktualizuj aplikáciu')).toBeTruthy();
    expect(screen.queryByText('Prihlásenie')).toBeNull();
  });
});
