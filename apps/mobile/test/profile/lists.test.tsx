import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from 'expo-router/testing-library';
import { returnToForeground } from '../support/app-state';
import { json, noContent, problem } from '../support/fake-api';
import { heldResponse } from '../support/held-response';
import { press, settleApp } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import {
  BOOK,
  catalogueBook,
  JANA_ID,
  libraryItem,
  OTHER_BOOK,
  OTHER_WORK_ID,
  ownProfile,
  page,
  queryOf,
  readingTree,
  servesBooks,
  servesOwnProfile,
  summary,
  WORK_ID,
} from './profile-fixtures';

const OTHER_TREE = readingTree({
  readingId: 'c1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  workId: OTHER_WORK_ID,
});

async function signedInReader() {
  const device = await prepareDevice({ signedIn: true });
  servesOwnProfile(device.api);

  return device;
}

async function searchBooks(query: string): Promise<void> {
  await fireEvent.changeText(await screen.findByLabelText('Hľadať knihu'), query);
}

describe('book search', () => {
  it('loads more results on request', async () => {
    const device = await signedInReader();
    device.api.on(
      'GET',
      '/v1/books',
      () => json(200, { items: [BOOK], nextOffset: 20 }),
      () => json(200, { items: [OTHER_BOOK], nextOffset: null }),
    );
    await renderApp('/library-add');

    await searchBooks('kniha');
    await press('Načítať ďalšie');

    expect(await screen.findByText(OTHER_BOOK.title)).toBeTruthy();
    expect(screen.getByText(BOOK.title)).toBeTruthy();
    expect(queryOf(device.api.requestsTo('GET', '/v1/books')[1], 'offset')).toBe('20');
    expect(screen.queryByRole('button', { name: 'Načítať ďalšie' })).toBeNull();
  });

  it('retries a failed search', async () => {
    const device = await signedInReader();
    device.api.on(
      'GET',
      '/v1/books',
      () => problem(503, 'service_unavailable'),
      () => json(200, { items: [BOOK], nextOffset: null }),
    );
    await renderApp('/library-add');

    await searchBooks('princ');

    expect(await screen.findByText('Hľadanie kníh sa nepodarilo.')).toBeTruthy();

    await press('Skúsiť znova');

    expect(await screen.findByText(BOOK.title)).toBeTruthy();
    expect(device.api.requestsTo('GET', '/v1/books')).toHaveLength(2);
  });

  it('keeps a book disabled while it is being added', async () => {
    const device = await signedInReader();
    const adding = heldResponse();
    device.api.on('GET', '/v1/books', () => json(200, { items: [BOOK], nextOffset: null }));
    device.api.on('PUT', `/v1/me/library/want-to-read/${BOOK.id}`, adding.responder);
    await renderApp('/library-add');

    await searchBooks('princ');
    await press(`Pridať ${BOOK.title}`);

    expect(screen.getByRole('button', { name: `Pridať ${BOOK.title}` })).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: `Pridať ${BOOK.title}` }));
    adding.release(noContent());

    expect(await screen.findByText('Na poličke')).toBeTruthy();
    expect(device.api.requestsTo('PUT', `/v1/me/library/want-to-read/${BOOK.id}`)).toHaveLength(1);
  });
});

describe('paged lists', () => {
  it('tells a book outage apart from a book that left the catalogue', async () => {
    const device = await signedInReader();
    device.api.on('GET', '/v1/me/forest', () => json(200, page([readingTree()])));
    device.api.on(
      'GET',
      `/v1/books/${WORK_ID}`,
      () => problem(503, 'service_unavailable'),
      () => json(200, catalogueBook(BOOK)),
    );
    await renderApp('/profile');

    expect(
      await screen.findByRole('button', {
        name: 'Knihu sa nepodarilo načítať., Mladý strom · Dočítané 20. 11. 2026',
      }),
    ).toBeTruthy();
    expect(screen.queryByText('Kniha už nie je v katalógu')).toBeNull();

    await press('Skúsiť znova');

    expect(await screen.findByText(BOOK.title)).toBeTruthy();
    expect(screen.queryAllByText('Knihu sa nepodarilo načítať.')).toHaveLength(0);
  });

  it('keeps the rows and offers a retry when a refresh fails', async () => {
    const device = await signedInReader();
    servesBooks(device.api);
    device.api.on(
      'GET',
      '/v1/me/forest',
      () => json(200, page([readingTree()])),
      () => problem(503, 'service_unavailable'),
      () => json(200, page([readingTree(), OTHER_TREE])),
    );
    await renderApp('/profile');

    expect(await screen.findByText(BOOK.title)).toBeTruthy();

    await returnToForeground();

    expect(await screen.findByText('Niečo sa pokazilo. Skús to znova.')).toBeTruthy();
    expect(screen.getByText(BOOK.title)).toBeTruthy();

    await press('Skúsiť znova');

    expect(await screen.findByText(OTHER_BOOK.title)).toBeTruthy();
    expect(screen.queryByText('Niečo sa pokazilo. Skús to znova.')).toBeNull();
  });

  it('drops the rows when the list no longer exists', async () => {
    const device = await signedInReader();
    device.api.on(
      'GET',
      `/v1/profiles/${JANA_ID}/followers`,
      () => json(200, page([summary({ userId: OTHER_WORK_ID, displayName: 'Peter' })])),
      () => problem(404, 'profile_not_found'),
    );
    await renderApp(`/people/${JANA_ID}/followers`);

    expect(await screen.findByText('Peter')).toBeTruthy();

    await returnToForeground();

    expect(await screen.findByText('Zoznam sa nepodarilo načítať.')).toBeTruthy();
    expect(screen.queryByText('Peter')).toBeNull();
  });

  it('shows a row only once when it moves into the next page', async () => {
    const device = await signedInReader();
    servesBooks(device.api);
    device.api.on(
      'GET',
      '/v1/me/forest',
      () => json(200, page([readingTree()], 20)),
      () => json(200, page([readingTree(), OTHER_TREE])),
    );
    await renderApp('/profile');

    await press('Načítať ďalšie');

    expect(await screen.findByText(OTHER_BOOK.title)).toBeTruthy();
    expect(screen.getAllByText(BOOK.title)).toHaveLength(1);
  });

  it('refreshes every loaded page when the app comes back', async () => {
    const device = await signedInReader();
    servesBooks(device.api);
    const firstPage = () => json(200, page([readingTree()], 20));
    const secondPage = () => json(200, page([OTHER_TREE]));
    device.api.on('GET', '/v1/me/forest', firstPage, secondPage, firstPage, secondPage);
    await renderApp('/profile');

    await press('Načítať ďalšie');
    expect(await screen.findByText(OTHER_BOOK.title)).toBeTruthy();

    await returnToForeground();

    expect(await screen.findByText(OTHER_BOOK.title)).toBeTruthy();
    expect(screen.getByText(BOOK.title)).toBeTruthy();
    const offsets = device.api
      .requestsTo('GET', '/v1/me/forest')
      .map((request) => queryOf(request, 'offset'));
    expect(offsets).toEqual(['0', '20', '0', '20']);
  });
});

describe('privacy saves', () => {
  it('keep a setting another device changed while the save was running', async () => {
    const device = await prepareDevice({ signedIn: true });
    const saving = heldResponse();
    const privacy = {
      liveSessions: 'followers',
      readingActivity: 'followers',
      forest: 'followers',
    };
    device.api.on(
      'GET',
      '/v1/me/profile',
      () => json(200, ownProfile()),
      () => json(200, ownProfile({ followListsVisibility: 'nobody' })),
    );
    device.api.on('GET', '/v1/me/reading-privacy', () => json(200, privacy));
    device.api.on('PUT', '/v1/me/reading-privacy', saving.responder);
    await renderApp('/profile-privacy');

    await screen.findByText('Kto vidí môj les');
    await fireEvent.press(screen.getByRole('radio', { name: 'Kto vidí môj les, Nikto' }));
    await returnToForeground();
    const followLists = 'Kto vidí moje zoznamy sledujúcich a sledovaných';
    expect(await screen.findByRole('radio', { name: `${followLists}, Nikto` })).toBeChecked();

    saving.release(json(200, { ...privacy, forest: 'nobody' }));
    await settleApp();

    expect(screen.getByRole('radio', { name: 'Kto vidí môj les, Nikto' })).toBeChecked();
    expect(screen.getByRole('radio', { name: `${followLists}, Nikto` })).toBeChecked();
  });
});

describe('paged lists that change between pages', () => {
  it('keeps every row and offers a retry when a later page fails to refresh', async () => {
    const device = await signedInReader();
    servesBooks(device.api);
    device.api.on(
      'GET',
      '/v1/me/forest',
      () => json(200, page([readingTree()], 20)),
      () => json(200, page([OTHER_TREE])),
      () => json(200, page([readingTree()], 20)),
      () => problem(503, 'service_unavailable'),
    );
    await renderApp('/profile');

    await press('Načítať ďalšie');
    expect(await screen.findByText(OTHER_BOOK.title)).toBeTruthy();

    await returnToForeground();

    expect(await screen.findByText('Niečo sa pokazilo. Skús to znova.')).toBeTruthy();
    expect(screen.getByText(BOOK.title)).toBeTruthy();
    expect(screen.getByText(OTHER_BOOK.title)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Skúsiť znova' })).toBeTruthy();
  });

  it('drops the rows when the next page says the list no longer exists', async () => {
    const device = await signedInReader();
    device.api.on(
      'GET',
      `/v1/profiles/${JANA_ID}/followers`,
      () => json(200, page([summary({ userId: OTHER_WORK_ID, displayName: 'Peter' })], 20)),
      () => problem(404, 'profile_not_found'),
    );
    await renderApp(`/people/${JANA_ID}/followers`);

    await press('Načítať ďalšie');

    expect(await screen.findByText('Zoznam sa nepodarilo načítať.')).toBeTruthy();
    expect(screen.queryByText('Peter')).toBeNull();
  });

  it('offers the next page after an empty first page', async () => {
    const device = await signedInReader();
    device.api.on(
      'GET',
      `/v1/profiles/${JANA_ID}/followers`,
      () => json(200, page([], 20)),
      () => json(200, page([summary({ userId: OTHER_WORK_ID, displayName: 'Peter' })])),
    );
    await renderApp(`/people/${JANA_ID}/followers`);

    await press('Načítať ďalšie');

    expect(await screen.findByText('Peter')).toBeTruthy();
  });

  it('retries the next page after an empty first page', async () => {
    const device = await signedInReader();
    device.api.on(
      'GET',
      `/v1/profiles/${JANA_ID}/followers`,
      () => json(200, page([], 20)),
      () => problem(503, 'service_unavailable'),
      () => json(200, page([summary({ userId: OTHER_WORK_ID, displayName: 'Peter' })])),
    );
    await renderApp(`/people/${JANA_ID}/followers`);

    await press('Načítať ďalšie');
    await press('Skúsiť znova');

    expect(await screen.findByText('Peter')).toBeTruthy();
    const requests = device.api.requestsTo('GET', `/v1/profiles/${JANA_ID}/followers`);
    expect(requests.map((request) => queryOf(request, 'offset'))).toEqual(['0', '20', '20']);
  });

  it('retries a book of a later page without dropping that page', async () => {
    const device = await signedInReader();
    const firstPage = () => json(200, page([readingTree()], 20));
    const secondPage = () => json(200, page([OTHER_TREE]));
    device.api.on('GET', '/v1/me/forest', firstPage, secondPage, firstPage, secondPage);
    device.api.on('GET', `/v1/books/${WORK_ID}`, () => json(200, catalogueBook(BOOK)));
    device.api.on(
      'GET',
      `/v1/books/${OTHER_WORK_ID}`,
      () => problem(503, 'service_unavailable'),
      () => json(200, catalogueBook(OTHER_BOOK)),
    );
    await renderApp('/profile');

    await press('Načítať ďalšie');
    expect(await screen.findAllByText('Knihu sa nepodarilo načítať.')).not.toHaveLength(0);

    await press('Skúsiť znova');

    expect(await screen.findByText(OTHER_BOOK.title)).toBeTruthy();
    expect(screen.getByText(BOOK.title)).toBeTruthy();
  });

  it('shows a book added just before going back to the shelf', async () => {
    const device = await signedInReader();
    const adding = heldResponse();
    let added = false;
    device.api.on('GET', '/v1/me/library', () => json(200, page(added ? [libraryItem()] : [])));
    device.api.on('GET', '/v1/books', () => json(200, { items: [BOOK], nextOffset: null }));
    device.api.on('PUT', `/v1/me/library/want-to-read/${BOOK.id}`, adding.responder);
    await renderApp('/profile');

    await fireEvent.press(await screen.findByRole('tab', { name: 'Knižnica' }));
    await press('Pridať knihu');
    await searchBooks('princ');
    await press(`Pridať ${BOOK.title}`);
    await press('Späť');
    await settleApp();
    added = true;
    adding.release(noContent());

    expect(await screen.findByText(BOOK.title)).toBeTruthy();
  });
});
