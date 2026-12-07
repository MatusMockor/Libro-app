import { describe, expect, it } from '@jest/globals';
import { screen } from 'expo-router/testing-library';
import { bodyOf, noContent, problem } from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import { launchFromLink, prepareDevice, renderApp } from '../support/test-app';

const SENT =
  'Ak k tomuto e-mailu existuje účet, poslali sme naň odkaz na nové heslo. Skontroluj si schránku.';

const RESET_TOKEN = 'Qx7_-aB3cD4eF5gH6iJ7kL8mN9oP0qR1sT2uV3wX4yZ';

const RESET_LINK = `readmore://reset-password?token=${RESET_TOKEN}`;

describe('forgot password', () => {
  it('shows the check-your-email message once the request is accepted', async () => {
    const device = await prepareDevice();
    device.api.on('POST', '/v1/auth/password-reset', () => noContent(202));
    await renderApp('/sign-in');

    await press('Zabudnuté heslo?');
    await typeInto('E-mail', 'reader@example.com');
    await press('Poslať odkaz');

    expect(await screen.findByText(SENT)).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/auth/password-reset')[0])).toEqual({
      email: 'reader@example.com',
    });
  });

  it('shows the rate limit', async () => {
    const device = await prepareDevice();
    device.api.on('POST', '/v1/auth/password-reset', () => problem(429, 'too_many_requests'));
    await renderApp('/forgot-password');

    await typeInto('E-mail', 'reader@example.com');
    await press('Poslať odkaz');

    expect(
      await screen.findByText('Príliš veľa pokusov. Počkaj chvíľu a skús to znova.'),
    ).toBeTruthy();
    expect(screen.queryByText(SENT)).toBeNull();
  });
});

describe('new password from the link', () => {
  it('opens the reset link and sets the new password', async () => {
    const device = await prepareDevice();
    device.api.on('POST', '/v1/auth/password-reset/confirm', () => noContent());
    await launchFromLink(RESET_LINK);

    expect(await screen.findByLabelText('Nové heslo')).toBeTruthy();
    expect(screen).toHavePathname('/reset-password');
    await typeInto('Nové heslo', 'a brand new password');
    await press('Uložiť heslo');

    expect(await screen.findByText('Heslo je zmenené. Prihlás sa novým heslom.')).toBeTruthy();
    expect(
      await bodyOf(device.api.requestsTo('POST', '/v1/auth/password-reset/confirm')[0]),
    ).toEqual({ token: RESET_TOKEN, password: 'a brand new password' });

    await press('Pokračovať na prihlásenie');

    expect(await screen.findByText('Prihlásenie')).toBeTruthy();
  });

  it('opens for a signed-in reader and signs them out after the reset', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('POST', '/v1/auth/password-reset/confirm', () => noContent());
    await launchFromLink(RESET_LINK);

    await typeInto('Nové heslo', 'a brand new password');
    await press('Uložiť heslo');

    expect(await screen.findByText('Heslo je zmenené. Prihlás sa novým heslom.')).toBeTruthy();
    expect(await device.tokens.read()).toBeUndefined();
    expect(device.api.requestsTo('POST', '/v1/auth/logout')).toHaveLength(0);
  });

  it('shows an expired link', async () => {
    const device = await prepareDevice();
    device.api.on('POST', '/v1/auth/password-reset/confirm', () =>
      problem(400, 'invalid_password_reset_token'),
    );
    await launchFromLink(RESET_LINK);

    await typeInto('Nové heslo', 'a brand new password');
    await press('Uložiť heslo');

    expect(
      await screen.findByText('Odkaz na obnovu hesla je neplatný alebo vypršal. Požiadaj o nový.'),
    ).toBeTruthy();
  });

  it('checks the new password before sending it', async () => {
    const device = await prepareDevice();
    await launchFromLink(RESET_LINK);

    await typeInto('Nové heslo', 'short');
    await press('Uložiť heslo');

    expect(await screen.findByText('Heslo musí mať aspoň 10 znakov.')).toBeTruthy();
    expect(device.api.requests).toHaveLength(0);
  });

  it('explains a link without a token', async () => {
    await prepareDevice();
    await launchFromLink('readmore://reset-password');

    expect(
      await screen.findByText('Odkaz na obnovu hesla je neúplný. Požiadaj o nový.'),
    ).toBeTruthy();
  });
});
