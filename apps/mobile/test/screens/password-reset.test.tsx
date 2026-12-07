import { describe, expect, it } from '@jest/globals';
import { router } from 'expo-router';
import { act, screen } from 'expo-router/testing-library';
import { bodyOf, noContent, problem } from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import { launchFromLink, prepareDevice, renderApp } from '../support/test-app';

const SENT =
  'Ak k tomuto e-mailu existuje účet, poslali sme naň odkaz na nové heslo. Skontroluj si schránku.';

const RESET_TOKEN = 'Qx7_-aB3cD4eF5gH6iJ7kL8mN9oP0qR1sT2uV3wX4yZ';

const RESET_LINK = `readmore://reset-password?token=${RESET_TOKEN}`;

const OTHER_RESET_TOKEN = 'Zy9_-xW8vU7tS6rQ5pO4nM3lK2jI1hG0fE9dC8bA7z6';

const DONE = 'Heslo je zmenené. Prihlás sa novým heslom.';

const EXPIRED = 'Odkaz na obnovu hesla je neplatný alebo vypršal. Požiadaj o nový.';

const DEVICE_NOT_SIGNED_OUT =
  'Uložené prihlásenie sa z tohto zariadenia nepodarilo vymazať. Ak ťa aplikácia po spustení prihlási, odhlás sa v nastaveniach.';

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

  it('drops the earlier confirmation when another request fails', async () => {
    const device = await prepareDevice();
    device.api.on(
      'POST',
      '/v1/auth/password-reset',
      () => noContent(202),
      () => problem(429, 'too_many_requests'),
    );
    await renderApp('/forgot-password');
    await typeInto('E-mail', 'reader@example.com');
    await press('Poslať odkaz');
    expect(await screen.findByText(SENT)).toBeTruthy();

    await typeInto('E-mail', 'other@example.com');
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
    expect(screen.queryByText(DEVICE_NOT_SIGNED_OUT)).toBeNull();
  });

  it('says when the stored sign-in could not be deleted after the reset', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('POST', '/v1/auth/password-reset/confirm', () => noContent());
    await launchFromLink(RESET_LINK);
    device.secureStore.failDeletes = true;

    await typeInto('Nové heslo', 'a brand new password');
    await press('Uložiť heslo');

    expect(await screen.findByText(DONE)).toBeTruthy();
    expect(screen.getByText(DEVICE_NOT_SIGNED_OUT)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Uložiť heslo' })).toBeNull();
  });

  it('asks for the new password again when another link opens the finished screen', async () => {
    const device = await prepareDevice();
    device.api.on('POST', '/v1/auth/password-reset/confirm', () => noContent());
    await launchFromLink(RESET_LINK);
    await typeInto('Nové heslo', 'a brand new password');
    await press('Uložiť heslo');
    expect(await screen.findByText(DONE)).toBeTruthy();

    await act(async () => {
      router.setParams({ token: OTHER_RESET_TOKEN });
      await Promise.resolve();
    });
    await typeInto('Nové heslo', 'another brand new password');
    await press('Uložiť heslo');

    expect(await screen.findByText(DONE)).toBeTruthy();
    expect(
      await bodyOf(device.api.requestsTo('POST', '/v1/auth/password-reset/confirm')[1]),
    ).toEqual({ token: OTHER_RESET_TOKEN, password: 'another brand new password' });
  });

  it('opens another link with an empty form', async () => {
    await prepareDevice();
    await launchFromLink(RESET_LINK);
    await typeInto('Nové heslo', 'short');
    await press('Uložiť heslo');
    expect(await screen.findByText('Heslo musí mať aspoň 10 znakov.')).toBeTruthy();

    await act(async () => {
      router.setParams({ token: OTHER_RESET_TOKEN });
      await Promise.resolve();
    });

    expect((await screen.findByLabelText('Nové heslo')).props.value).toBe('');
    expect(screen.queryByText('Heslo musí mať aspoň 10 znakov.')).toBeNull();
  });

  it('shows an expired link', async () => {
    const device = await prepareDevice();
    device.api.on('POST', '/v1/auth/password-reset/confirm', () =>
      problem(400, 'invalid_password_reset_token'),
    );
    await launchFromLink(RESET_LINK);

    await typeInto('Nové heslo', 'a brand new password');
    await press('Uložiť heslo');

    expect(await screen.findByText(EXPIRED)).toBeTruthy();

    await press('Späť na prihlásenie');

    expect(await screen.findByText('Prihlásenie')).toBeTruthy();
  });

  it('leads a signed-in reader home from an expired link', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('POST', '/v1/auth/password-reset/confirm', () =>
      problem(400, 'invalid_password_reset_token'),
    );
    await launchFromLink(RESET_LINK);
    await typeInto('Nové heslo', 'a brand new password');
    await press('Uložiť heslo');
    expect(await screen.findByText(EXPIRED)).toBeTruthy();

    await press('Späť');

    expect(screen).toHavePathname('/');
  });

  it('checks the new password before sending it', async () => {
    const device = await prepareDevice();
    await launchFromLink(RESET_LINK);

    await typeInto('Nové heslo', 'short');
    await press('Uložiť heslo');

    expect(await screen.findByText('Heslo musí mať aspoň 10 znakov.')).toBeTruthy();
    expect(screen.getByLabelText('Nové heslo, Heslo musí mať aspoň 10 znakov.')).toBeTruthy();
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
