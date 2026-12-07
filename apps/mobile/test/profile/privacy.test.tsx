import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from 'expo-router/testing-library';
import { bodyOf, json, noContent, problem } from '../support/fake-api';
import { press } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import { JANA_ID, ownProfile, page, servesOwnProfile, summary } from './profile-fixtures';

const PRIVACY = { liveSessions: 'followers', readingActivity: 'followers', forest: 'followers' };

async function privacyDevice() {
  const device = await prepareDevice({ signedIn: true });
  servesOwnProfile(device.api);
  device.api.on('GET', '/v1/me/reading-privacy', () => json(200, PRIVACY));

  return device;
}

describe('privacy', () => {
  it('opens from settings and shows the current choices', async () => {
    await privacyDevice();
    await renderApp('/settings');

    await press('Súkromie');

    expect(await screen.findByText('Kto vidí môj les')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Kto vidí môj les, Sledujúci' })).toBeChecked();
    expect(
      screen.getByRole('radio', {
        name: 'Kto vidí moje zoznamy sledujúcich a sledovaných, Všetci',
      }),
    ).toBeChecked();
  });

  it('changes one reading setting at once', async () => {
    const device = await privacyDevice();
    device.api.on('PUT', '/v1/me/reading-privacy', () =>
      json(200, { ...PRIVACY, forest: 'nobody' }),
    );
    await renderApp('/profile-privacy');

    await screen.findByText('Kto vidí môj les');
    await fireEvent.press(screen.getByRole('radio', { name: 'Kto vidí môj les, Nikto' }));

    expect(await bodyOf(device.api.requestsTo('PUT', '/v1/me/reading-privacy')[0])).toEqual({
      forest: 'nobody',
    });
    expect(screen.getByRole('radio', { name: 'Kto vidí môj les, Nikto' })).toBeChecked();
    expect(
      screen.getByRole('radio', { name: 'Kto vidí, že práve čítam, a môže sa pridať, Sledujúci' }),
    ).toBeChecked();
  });

  it('hides my follow lists', async () => {
    const device = await privacyDevice();
    device.api.on('PATCH', '/v1/me/profile', () =>
      json(200, ownProfile({ followListsVisibility: 'nobody' })),
    );
    await renderApp('/profile-privacy');

    const label = 'Kto vidí moje zoznamy sledujúcich a sledovaných';
    await screen.findByText(label);
    await fireEvent.press(screen.getByRole('radio', { name: `${label}, Nikto` }));

    expect(await bodyOf(device.api.requestsTo('PATCH', '/v1/me/profile')[0])).toEqual({
      followListsVisibility: 'nobody',
    });
    expect(screen.getByRole('radio', { name: `${label}, Nikto` })).toBeChecked();
  });

  it('keeps the choice when saving fails', async () => {
    const device = await privacyDevice();
    device.api.on('PUT', '/v1/me/reading-privacy', () => problem(503, 'service_unavailable'));
    await renderApp('/profile-privacy');

    await screen.findByText('Kto vidí môj les');
    await fireEvent.press(screen.getByRole('radio', { name: 'Kto vidí môj les, Nikto' }));

    expect(await screen.findByText('Niečo sa pokazilo. Skús to znova.')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Kto vidí môj les, Sledujúci' })).toBeChecked();
  });

  it('tolerates a setting value the app does not know', async () => {
    const device = await prepareDevice({ signedIn: true });
    servesOwnProfile(device.api);
    device.api.on('GET', '/v1/me/reading-privacy', () =>
      json(200, { ...PRIVACY, forest: 'close_friends' }),
    );
    await renderApp('/profile-privacy');

    await screen.findByText('Kto vidí môj les');

    expect(screen.getByRole('radio', { name: 'Kto vidí môj les, Sledujúci' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Kto vidí môj les, Nikto' })).not.toBeChecked();
  });

  it('lists blocked readers and unblocks one', async () => {
    const device = await privacyDevice();
    let unblocked = false;
    device.api.on('GET', '/v1/me/blocks', () => json(200, page(unblocked ? [] : [summary()])));
    device.api.on('DELETE', `/v1/profiles/${JANA_ID}/block`, () => {
      unblocked = true;

      return noContent();
    });
    await renderApp('/profile-privacy');

    await press('Zablokovaní čitatelia');
    await press('Odblokovať Jana Nováková');

    expect(await screen.findByText('Nikoho nemáš zablokovaného.')).toBeTruthy();
    expect(device.api.requestsTo('DELETE', `/v1/profiles/${JANA_ID}/block`)).toHaveLength(1);
  });
});
