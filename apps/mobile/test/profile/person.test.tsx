import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from 'expo-router/testing-library';
import { bodyOf, json, noContent, problem } from '../support/fake-api';
import { press, settleApp, typeInto } from '../support/screen-actions';
import { returnToForeground } from '../support/app-state';
import { heldResponse } from '../support/held-response';
import { prepareDevice, renderApp } from '../support/test-app';
import {
  BOOK,
  JANA_ID,
  MY_ID,
  page,
  profile,
  queryOf,
  READING_ID,
  readingTree,
  servesBooks,
  servesOwnProfile,
  summary,
} from './profile-fixtures';

async function viewingJana(overrides: Parameters<typeof profile>[0] = {}) {
  const device = await prepareDevice({ signedIn: true });
  servesOwnProfile(device.api);
  servesBooks(device.api);
  device.api.on('GET', `/v1/profiles/${JANA_ID}`, () => json(200, profile(overrides)));
  device.api.on('GET', `/v1/profiles/${JANA_ID}/forest`, () => json(200, page([])));

  return device;
}

describe('another reader’s profile', () => {
  it('shows the profile with the official badge and preset avatar', async () => {
    await viewingJana();
    await renderApp(`/people/${JANA_ID}`);

    expect(await screen.findByText('Jana Nováková')).toBeTruthy();
    expect(screen.getByText('Oficiálny účet Libro')).toBeTruthy();
    expect(screen.getByTestId('avatar-preset-avatar_03')).toBeTruthy();
    expect(
      screen.getByText(
        'Les je zatiaľ prázdny, alebo ho čitateľ zdieľa len so svojimi sledujúcimi.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('tab', { name: 'Knižnica' })).toBeNull();
  });

  it('follows and unfollows', async () => {
    const device = await viewingJana();
    device.api.on('PUT', `/v1/profiles/${JANA_ID}/follow`, () => noContent());
    device.api.on('DELETE', `/v1/profiles/${JANA_ID}/follow`, () => noContent());
    await renderApp(`/people/${JANA_ID}`);

    await press('Sledovať');

    expect(await screen.findByRole('button', { name: 'Prestať sledovať' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sledujúci: 11' })).toBeTruthy();

    await press('Prestať sledovať');

    expect(await screen.findByRole('button', { name: 'Sledovať' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sledujúci: 10' })).toBeTruthy();
    expect(device.api.requestsTo('PUT', `/v1/profiles/${JANA_ID}/follow`)).toHaveLength(1);
    expect(device.api.requestsTo('DELETE', `/v1/profiles/${JANA_ID}/follow`)).toHaveLength(1);
  });

  it('shows the shared forest once I follow', async () => {
    const device = await viewingJana();
    device.api.on(
      'GET',
      `/v1/profiles/${JANA_ID}/forest`,
      () => json(200, page([])),
      () => json(200, page([readingTree()])),
    );
    device.api.on('PUT', `/v1/profiles/${JANA_ID}/follow`, () => noContent());
    await renderApp(`/people/${JANA_ID}`);

    expect(
      await screen.findByText(
        'Les je zatiaľ prázdny, alebo ho čitateľ zdieľa len so svojimi sledujúcimi.',
      ),
    ).toBeTruthy();

    await press('Sledovať');

    expect(await screen.findByText(BOOK.title)).toBeTruthy();
    expect(device.api.requestsTo('GET', `/v1/profiles/${JANA_ID}/forest`)).toHaveLength(2);
  });

  it('explains when following is not possible', async () => {
    const device = await viewingJana();
    device.api.on('PUT', `/v1/profiles/${JANA_ID}/follow`, () =>
      problem(409, 'follow_limit_reached'),
    );
    await renderApp(`/people/${JANA_ID}`);

    await press('Sledovať');

    expect(await screen.findByText('Sleduješ už najviac čitateľov, koľko sa dá.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sledovať' })).toBeTruthy();
  });

  it('blocks after a confirmation and can unblock', async () => {
    const device = await viewingJana({ followedByMe: true });
    device.api.on(
      'GET',
      `/v1/profiles/${JANA_ID}`,
      () => json(200, profile({ followedByMe: true })),
      () => json(200, profile({ followedByMe: false, followerCount: 9, blockedByMe: true })),
      () => json(200, profile({ followedByMe: false, followerCount: 9 })),
    );
    device.api.on('PUT', `/v1/profiles/${JANA_ID}/block`, () => noContent());
    device.api.on('DELETE', `/v1/profiles/${JANA_ID}/block`, () => noContent());
    await renderApp(`/people/${JANA_ID}`);

    await press('Zablokovať');

    expect(device.api.requestsTo('PUT', `/v1/profiles/${JANA_ID}/block`)).toHaveLength(0);

    await press('Áno, zablokovať');

    expect(await screen.findByText('Čitateľ je zablokovaný.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sledujúci: 9' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sledovať' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Prestať sledovať' })).toBeNull();

    await press('Odblokovať');

    expect(await screen.findByRole('button', { name: 'Zablokovať' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sledovať' })).toBeTruthy();
    expect(device.api.requestsTo('DELETE', `/v1/profiles/${JANA_ID}/block`)).toHaveLength(1);
  });

  it('reports the profile with a reason and a note', async () => {
    const device = await viewingJana();
    device.api.on('POST', '/v1/reports', () => noContent());
    await renderApp(`/people/${JANA_ID}`);

    await press('Nahlásiť profil');

    expect(await screen.findByRole('button', { name: 'Odoslať nahlásenie' })).toBeDisabled();

    await fireEvent.press(screen.getByRole('radio', { name: 'Spam' }));
    await typeInto('Poznámka (nepovinné)', '  Ponúka lacné knihy.  ');
    await press('Odoslať nahlásenie');

    expect(await screen.findByText('Ďakujeme. Tím Libro sa na to pozrie.')).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/reports')[0])).toEqual({
      targetType: 'user',
      targetId: JANA_ID,
      reason: 'spam',
      text: 'Ponúka lacné knihy.',
    });
  });

  it('shows why a report was refused', async () => {
    const device = await viewingJana();
    device.api.on('POST', '/v1/reports', () => problem(429, 'too_many_requests'));
    await renderApp(`/people/${JANA_ID}/report`);

    await fireEvent.press(await screen.findByRole('radio', { name: 'Iné' }));
    await press('Odoslať nahlásenie');

    expect(
      await screen.findByText('Príliš veľa pokusov. Počkaj chvíľu a skús to znova.'),
    ).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/reports')[0])).toEqual({
      targetType: 'user',
      targetId: JANA_ID,
      reason: 'other',
    });
  });

  it('opens my own profile tab instead of my profile as a stranger', async () => {
    const device = await prepareDevice({ signedIn: true });
    servesOwnProfile(device.api);
    device.api.on('GET', `/v1/profiles/${MY_ID}`, () => json(200, profile({ userId: MY_ID })));
    device.api.on('GET', '/v1/me/forest', () => json(200, page([])));
    await renderApp(`/people/${MY_ID}`);

    expect(await screen.findByRole('button', { name: 'Upraviť profil' })).toBeTruthy();
    expect(screen).toHavePathname('/profile');
  });

  it('shows an unknown profile', async () => {
    const device = await prepareDevice({ signedIn: true });
    servesOwnProfile(device.api);
    device.api.on('GET', `/v1/profiles/${JANA_ID}`, () => problem(404, 'profile_not_found'));
    await renderApp(`/people/${JANA_ID}`);

    expect(await screen.findByText('Tento profil neexistuje.')).toBeTruthy();
  });

  it('opens a tree from a shared forest', async () => {
    const device = await viewingJana();
    device.api.on('GET', `/v1/profiles/${JANA_ID}/forest`, () => json(200, page([readingTree()])));
    device.api.on('GET', `/v1/profiles/${JANA_ID}/readings/${READING_ID}/tree`, () =>
      json(200, readingTree({ tree: { ...readingTree().tree, stage: 'mature' } })),
    );
    await renderApp(`/people/${JANA_ID}`);

    await fireEvent.press(
      await screen.findByRole('button', {
        name: 'Malý princ, Mladý strom · Dočítané 20. 11. 2026',
      }),
    );

    expect(await screen.findByText('2 h 30 min')).toBeTruthy();
    expect(
      screen.getByRole('image', { name: 'Malý princ, Košatý strom · Dočítané 20. 11. 2026' }),
    ).toBeTruthy();
    expect(screen).toHavePathname(`/people/${JANA_ID}/trees/${READING_ID}`);
  });

  it('shows hidden follow lists calmly', async () => {
    const device = await viewingJana();
    device.api.on('GET', `/v1/profiles/${JANA_ID}/following`, () => json(200, page([])));
    await renderApp(`/people/${JANA_ID}`);

    await fireEvent.press(await screen.findByRole('button', { name: 'Sledovaní: 2' }));

    expect(
      await screen.findByText('Zatiaľ tu nikto nie je. Čitateľ si tiež mohol tento zoznam skryť.'),
    ).toBeTruthy();
  });
});

describe('another reader’s profile after review fixes', () => {
  it('keeps follower counts that arrived while following was saved', async () => {
    const device = await viewingJana();
    const follow = heldResponse();
    let loads = 0;
    device.api.on('GET', `/v1/profiles/${JANA_ID}`, () => {
      loads += 1;

      return json(200, profile(loads === 1 ? {} : { followerCount: 20 }));
    });
    device.api.on('GET', `/v1/profiles/${JANA_ID}/followers`, () => json(200, page([])));
    device.api.on('PUT', `/v1/profiles/${JANA_ID}/follow`, follow.responder);
    await renderApp(`/people/${JANA_ID}`);

    await press('Sledovať');
    await fireEvent.press(await screen.findByRole('button', { name: 'Sledujúci: 10' }));
    await press('Späť');
    expect(await screen.findByRole('button', { name: 'Sledujúci: 20' })).toBeTruthy();
    follow.release(noContent());

    expect(await screen.findByRole('button', { name: 'Sledujúci: 21' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Prestať sledovať' })).toBeTruthy();
  });

  it('drops my follow when blocking even if the profile does not reload', async () => {
    const device = await viewingJana({ followedByMe: true });
    device.api.on(
      'GET',
      `/v1/profiles/${JANA_ID}`,
      () => json(200, profile({ followedByMe: true })),
      () => problem(503, 'service_unavailable'),
    );
    device.api.on('PUT', `/v1/profiles/${JANA_ID}/block`, () => noContent());
    device.api.on('DELETE', `/v1/profiles/${JANA_ID}/block`, () => noContent());
    await renderApp(`/people/${JANA_ID}`);

    await press('Zablokovať');
    await press('Áno, zablokovať');
    await press('Odblokovať');

    expect(await screen.findByRole('button', { name: 'Sledovať' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Prestať sledovať' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Sledujúci: 9' })).toBeTruthy();
  });

  it('knows a reader opened from the blocked list is blocked', async () => {
    const device = await viewingJana({ blockedByMe: true });
    device.api.on('GET', '/v1/me/blocks', () => json(200, page([summary()])));
    await renderApp('/profile-blocked');

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Jana Nováková, @jana.novakova' }),
    );

    expect(await screen.findByRole('button', { name: 'Odblokovať' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sledovať' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Zablokovať' })).toBeNull();
  });

  it('knows from the profile that I block a reader opened from anywhere', async () => {
    await viewingJana({ blockedByMe: true });
    await renderApp(`/people/${JANA_ID}`);

    expect(await screen.findByRole('button', { name: 'Odblokovať' })).toBeTruthy();
    expect(screen.getByText('Čitateľ je zablokovaný.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sledovať' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Zablokovať' })).toBeNull();
  });

  it('treats a profile without blockedByMe from an older server as not blocked', async () => {
    const device = await prepareDevice({ signedIn: true });
    servesOwnProfile(device.api);
    servesBooks(device.api);
    const withoutBlocking = Object.fromEntries(
      Object.entries(profile()).filter(([field]) => field !== 'blockedByMe'),
    );
    device.api.on('GET', `/v1/profiles/${JANA_ID}`, () => json(200, withoutBlocking));
    device.api.on('GET', `/v1/profiles/${JANA_ID}/forest`, () => json(200, page([])));
    await renderApp(`/people/${JANA_ID}`);

    expect(await screen.findByRole('button', { name: 'Zablokovať' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sledovať' })).toBeTruthy();
  });

  it('keeps a confirmed block over a refresh that started before it', async () => {
    const device = await viewingJana();
    const refresh = heldResponse();
    device.api.on(
      'GET',
      `/v1/profiles/${JANA_ID}`,
      () => json(200, profile()),
      refresh.responder,
      () => json(200, profile({ blockedByMe: true })),
    );
    device.api.on('PUT', `/v1/profiles/${JANA_ID}/block`, () => noContent());
    await renderApp(`/people/${JANA_ID}`);
    await screen.findByRole('button', { name: 'Zablokovať' });

    await returnToForeground();
    await press('Zablokovať');
    await press('Áno, zablokovať');
    expect(await screen.findByText('Čitateľ je zablokovaný.')).toBeTruthy();
    refresh.release(json(200, profile()));
    await settleApp();

    expect(screen.getByRole('button', { name: 'Odblokovať' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zablokovať' })).toBeNull();
  });

  it('does not offer cancelling a block that is already being saved', async () => {
    const device = await viewingJana();
    device.api.on(
      'GET',
      `/v1/profiles/${JANA_ID}`,
      () => json(200, profile()),
      () => json(200, profile({ blockedByMe: true })),
    );
    const block = heldResponse();
    device.api.on('PUT', `/v1/profiles/${JANA_ID}/block`, block.responder);
    await renderApp(`/people/${JANA_ID}`);

    await press('Zablokovať');
    await press('Áno, zablokovať');

    expect(screen.getByRole('button', { name: 'Zrušiť' })).toBeDisabled();
    block.release(noContent());
    expect(await screen.findByText('Čitateľ je zablokovaný.')).toBeTruthy();
  });

  it('does not treat my own profile as someone else’s when I cannot be identified', async () => {
    const device = await viewingJana();
    device.api.on('GET', '/v1/me', () => problem(503, 'service_unavailable'));
    await renderApp(`/people/${JANA_ID}`);

    expect(await screen.findByText('Profil sa nepodarilo načítať.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sledovať' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Nahlásiť profil' })).toBeNull();
  });

  it('checks the report note length the way the server counts it', async () => {
    const device = await viewingJana();
    device.api.on('POST', '/v1/reports', () => noContent());
    await renderApp(`/people/${JANA_ID}/report`);

    await fireEvent.press(await screen.findByRole('radio', { name: 'Spam' }));
    await typeInto('Poznámka (nepovinné)', `  ${'e\u0301'.repeat(500)}  `);
    await press('Odoslať nahlásenie');

    expect(await screen.findByText('Ďakujeme. Tím Libro sa na to pozrie.')).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/reports')[0])).toEqual({
      targetType: 'user',
      targetId: JANA_ID,
      reason: 'spam',
      text: '\u00e9'.repeat(500),
    });
  });

  it('refuses a report note longer than the server accepts', async () => {
    const device = await viewingJana();
    await renderApp(`/people/${JANA_ID}/report`);

    await fireEvent.press(await screen.findByRole('radio', { name: 'Spam' }));
    await typeInto('Poznámka (nepovinné)', 'a'.repeat(501));
    await press('Odoslať nahlásenie');

    expect(await screen.findByText('Text môže mať najviac 500 znakov.')).toBeTruthy();
    expect(device.api.requestsTo('POST', '/v1/reports')).toHaveLength(0);
  });
});

describe('people search', () => {
  it('finds readers by name and opens a profile', async () => {
    const device = await viewingJana();
    device.api.on('GET', '/v1/profiles', () => json(200, page([summary()])));
    device.api.on('GET', '/v1/me/forest', () => json(200, page([])));
    await renderApp('/profile');

    await press('Hľadať čitateľov');

    expect(await screen.findByText('Napíš aspoň 2 znaky.')).toBeTruthy();

    await typeInto('Meno alebo prezývka', 'j');

    expect(screen.getByText('Napíš aspoň 2 znaky.')).toBeTruthy();

    await typeInto('Meno alebo prezývka', 'jana');
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Jana Nováková, @jana.novakova' }),
    );

    expect(await screen.findByText('Oficiálny účet Libro')).toBeTruthy();
    const searches = device.api.requestsTo('GET', '/v1/profiles');
    expect(searches).toHaveLength(1);
    expect(queryOf(searches[0], 'q')).toBe('jana');
  });

  it('never offers results of an earlier query while the reader types', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('GET', '/v1/profiles', () => json(200, page([summary()])));
    await renderApp('/people/search');

    await typeInto('Meno alebo prezývka', 'jana');
    expect(
      await screen.findByRole('button', { name: 'Jana Nováková, @jana.novakova' }),
    ).toBeTruthy();
    await typeInto('Meno alebo prezývka', 'peter');

    expect(screen.queryByRole('button', { name: 'Jana Nováková, @jana.novakova' })).toBeNull();
  });

  it('says when nobody matches', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('GET', '/v1/profiles', () => json(200, page([])));
    await renderApp('/people/search');

    await typeInto('Meno alebo prezývka', 'nikto taký');

    expect(await screen.findByText('Nikoho takého sme nenašli.')).toBeTruthy();
  });
});
