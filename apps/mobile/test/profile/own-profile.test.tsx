import { describe, expect, it } from '@jest/globals';
import { computeTree } from '@libro/tree-engine';
import { fireEvent, screen } from 'expo-router/testing-library';
import { json, noContent, problem } from '../support/fake-api';
import { press } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import { drawingOf } from '../support/tree-drawing';
import {
  BOOK,
  JANA_ID,
  libraryItem,
  MY_ID,
  OTHER_BOOK,
  OTHER_WORK_ID,
  ownProfile,
  page,
  queryOf,
  READING_ID,
  readingTree,
  review,
  servesBooks,
  servesOwnProfile,
  summary,
} from './profile-fixtures';

async function signedInReader() {
  const device = await prepareDevice({ signedIn: true });
  servesOwnProfile(device.api);
  servesBooks(device.api);
  device.api.on('GET', '/v1/me/forest', () => json(200, page([])));

  return device;
}

async function openSection(name: string): Promise<void> {
  await fireEvent.press(await screen.findByRole('tab', { name }));
}

describe('own profile', () => {
  it('shows who I am as a reader', async () => {
    await signedInReader();
    await renderApp('/profile');

    expect(await screen.findByText('Mária')).toBeTruthy();
    expect(screen.getByText('@citatel123456')).toBeTruthy();
    expect(screen.getByText('Čítam pomaly a rada.')).toBeTruthy();
    expect(screen.getByText('„Správne vidíme len srdcom.“')).toBeTruthy();
    expect(screen.getByText('Kaviareň pod Lipou')).toBeTruthy();
    expect(screen.getByText('Klasika')).toBeTruthy();
    expect(screen.getByText('Poézia')).toBeTruthy();
    expect(screen.getByText(/1\. Malý princ/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sledujúci: 4' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sledovaní: 7' })).toBeTruthy();
    expect(screen.queryByText('Oficiálny účet Libro')).toBeNull();
    expect(screen.getByTestId('avatar-initial')).toBeTruthy();
  });

  it('shows the official badge and a photo avatar', async () => {
    const device = await prepareDevice({ signedIn: true });
    servesOwnProfile(device.api, {
      official: true,
      avatar: {
        variants: {
          small: { url: 'http://api.test/small.webp', width: 256, height: 256 },
          medium: { url: 'http://api.test/medium.webp', width: 1080, height: 1080 },
          large: { url: 'http://api.test/large.webp', width: 2048, height: 2048 },
        },
        urlsExpireAt: '2026-12-07T13:00:00.000Z',
      },
    });
    await renderApp('/profile');

    expect(await screen.findByText('Oficiálny účet Libro')).toBeTruthy();
    expect(screen.getByTestId('avatar-photo').props.source).toEqual({
      uri: 'http://api.test/medium.webp',
    });
  });

  it('falls back to the initial when the signed avatar no longer loads', async () => {
    const device = await prepareDevice({ signedIn: true });
    servesOwnProfile(device.api, {
      avatar: {
        variants: {
          small: { url: 'http://api.test/small.webp', width: 256, height: 256 },
          medium: { url: 'http://api.test/medium.webp', width: 1080, height: 1080 },
          large: { url: 'http://api.test/large.webp', width: 2048, height: 2048 },
        },
        urlsExpireAt: '2026-12-07T13:00:00.000Z',
      },
    });
    await renderApp('/profile');

    await fireEvent(await screen.findByTestId('avatar-photo'), 'error');

    expect(await screen.findByTestId('avatar-initial')).toBeTruthy();
    expect(screen.queryByTestId('avatar-photo')).toBeNull();
  });

  it('lets me retry when the profile does not load', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on(
      'GET',
      '/v1/me/profile',
      () => problem(503, 'service_unavailable'),
      () => json(200, ownProfile()),
    );
    device.api.on('GET', '/v1/me/forest', () => json(200, page([])));
    await renderApp('/profile');

    expect(await screen.findByText('Profil sa nepodarilo načítať.')).toBeTruthy();

    await press('Skúsiť znova');

    expect(await screen.findByText('Mária')).toBeTruthy();
  });

  it('shows an empty forest calmly', async () => {
    await signedInReader();
    await renderApp('/profile');

    expect(
      await screen.findByText(
        'Tvoj les zatiaľ čaká na prvý strom. Keď dočítaš knihu, vyrastie tu.',
      ),
    ).toBeTruthy();
  });

  it('lists my finished trees with their books and opens one', async () => {
    const device = await signedInReader();
    device.api.on('GET', '/v1/me/forest', () =>
      json(
        200,
        page([
          readingTree(),
          readingTree({
            readingId: 'b1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
            workId: OTHER_WORK_ID,
            finishedAt: '2026-10-01T09:00:00.000Z',
            tree: { ...readingTree().tree, stage: 'mature' },
          }),
        ]),
      ),
    );
    device.api.on('GET', `/v1/readings/${READING_ID}/tree`, () => json(200, readingTree()));
    await renderApp('/profile');

    expect(await screen.findByText('Proces')).toBeTruthy();
    expect(screen.getByText('Mladý strom · Dočítané 20. 11. 2026')).toBeTruthy();
    expect(screen.getByText('Košatý strom · Dočítané 1. 10. 2026')).toBeTruthy();
    expect(queryOf(device.api.requestsTo('GET', '/v1/me/forest')[0], 'offset')).toBe('0');

    await fireEvent.press(
      screen.getByRole('button', { name: 'Malý princ, Mladý strom · Dočítané 20. 11. 2026' }),
    );

    expect(await screen.findByText('Strom')).toBeTruthy();
    expect(await screen.findByText('2 h 30 min')).toBeTruthy();
    expect(screen.getByText('Sedenia')).toBeTruthy();
    expect(screen.getByText('6')).toBeTruthy();
    expect(screen.getByText('Postrehy priateľov')).toBeTruthy();
    expect(screen.getByText('Gratulácie')).toBeTruthy();
    expect(screen.queryByText('Spoločné čítania')).toBeNull();
    expect(screen).toHavePathname(`/forest/${READING_ID}`);
  });

  it('draws the trees of my forest and a tree in detail', async () => {
    const device = await signedInReader();
    const drawn = computeTree({
      seed: READING_ID,
      finished: true,
      sessions: [
        { activeSeconds: 3600, checkpoints: [{ page: 40 }], markedParts: [] },
        { activeSeconds: 5400, checkpoints: [{ page: 90 }], markedParts: [] },
      ],
      decorations: [],
    });
    const tree = { ...drawn, stage: 'young' as const };
    device.api.on('GET', '/v1/me/forest', () => json(200, page([{ ...readingTree(), tree }])));
    device.api.on('GET', `/v1/readings/${READING_ID}/tree`, () =>
      json(200, { ...readingTree(), tree: { ...tree, stage: 'mature' } }),
    );
    await renderApp('/profile');

    const card = await screen.findByRole('image', {
      name: 'Malý princ, Mladý strom · Dočítané 20. 11. 2026',
    });
    expect(tree.branches.length).toBeGreaterThan(0);
    expect(drawingOf(card).limbs).toBe(tree.branches.length);
    expect(drawingOf(card).ellipses).toBeGreaterThan(tree.leaves.length);

    await fireEvent.press(
      screen.getByRole('button', { name: 'Malý princ, Mladý strom · Dočítané 20. 11. 2026' }),
    );

    const detail = await screen.findByRole('image', {
      name: 'Malý princ, Košatý strom · Dočítané 20. 11. 2026',
    });
    expect(drawingOf(detail).limbs).toBe(tree.branches.length);
    expect(screen.getByText('Košatý strom · Dočítané 20. 11. 2026')).toBeTruthy();
  });

  it('asks for a newer app for a tree of an unknown engine version', async () => {
    const device = await signedInReader();
    device.api.on('GET', `/v1/readings/${READING_ID}/tree`, () =>
      json(200, { ...readingTree(), tree: { ...readingTree().tree, treeEngineVersion: 2 } }),
    );
    await renderApp(`/forest/${READING_ID}`);

    expect(await screen.findByText('Tento strom zobrazí novšia verzia aplikácie.')).toBeTruthy();
    expect(screen.getByText('Mladý strom · Dočítané 20. 11. 2026')).toBeTruthy();
    expect(screen.getByText('2 h 30 min')).toBeTruthy();
  });

  it('loads more trees on request', async () => {
    const device = await signedInReader();
    device.api.on(
      'GET',
      '/v1/me/forest',
      () => json(200, page([readingTree()], 20)),
      () =>
        json(
          200,
          page([
            readingTree({
              readingId: 'c1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
              workId: OTHER_WORK_ID,
            }),
          ]),
        ),
    );
    await renderApp('/profile');

    await press('Načítať ďalšie');

    expect(await screen.findByText(OTHER_BOOK.title)).toBeTruthy();
    expect(screen.getByText(BOOK.title)).toBeTruthy();
    expect(queryOf(device.api.requestsTo('GET', '/v1/me/forest')[1], 'offset')).toBe('20');
    expect(screen.queryByRole('button', { name: 'Načítať ďalšie' })).toBeNull();
  });

  it('shows a tree that is no longer available', async () => {
    const device = await signedInReader();
    device.api.on('GET', `/v1/readings/${READING_ID}/tree`, () =>
      problem(404, 'reading_not_found'),
    );
    await renderApp(`/forest/${READING_ID}`);

    expect(await screen.findByText('Tento strom nie je dostupný.')).toBeTruthy();
  });

  it('shows my reviews', async () => {
    const device = await signedInReader();
    device.api.on('GET', `/v1/profiles/${MY_ID}/reviews`, () =>
      json(200, { items: [review()], nextCursor: null }),
    );
    await renderApp('/profile');

    await openSection('Recenzie');

    expect(await screen.findByText('Krásna a smutná zároveň.')).toBeTruthy();
    expect(screen.getByLabelText('4 z 5 hviezdičiek')).toBeTruthy();
    expect(screen.getByText('Dočítané 20. 11. 2026')).toBeTruthy();
  });

  it('opens the list of my followers', async () => {
    const device = await signedInReader();
    device.api.on('GET', `/v1/profiles/${MY_ID}/followers`, () =>
      json(200, page([summary({ official: true })])),
    );
    device.api.on('GET', `/v1/profiles/${JANA_ID}`, () => problem(404, 'profile_not_found'));
    await renderApp('/profile');

    await fireEvent.press(await screen.findByRole('button', { name: 'Sledujúci: 4' }));

    expect(await screen.findByText('Jana Nováková')).toBeTruthy();
    expect(screen.getByText('@jana.novakova')).toBeTruthy();
    expect(screen).toHavePathname(`/people/${MY_ID}/followers`);

    await fireEvent.press(
      screen.getByRole('button', {
        name: 'Jana Nováková, @jana.novakova, Oficiálny účet Libro',
      }),
    );

    expect(await screen.findByText('Tento profil neexistuje.')).toBeTruthy();
  });
});

describe('library', () => {
  it('shows the shelves and removes a book I no longer want to read', async () => {
    const device = await signedInReader();
    let removed = false;
    device.api.on('GET', '/v1/me/library', (request) => {
      const shelf = new URL(request.url).searchParams.get('shelf');
      if (shelf === 'read') {
        return json(
          200,
          page([
            libraryItem({
              workId: OTHER_WORK_ID,
              book: OTHER_BOOK,
              addedAt: null,
              readingId: READING_ID,
              startedAt: '2026-10-01T09:00:00.000Z',
              finishedAt: '2026-11-20T18:30:00.000Z',
            }),
          ]),
        );
      }

      return json(200, page(shelf === 'want_to_read' && !removed ? [libraryItem()] : []));
    });
    device.api.on('DELETE', `/v1/me/library/want-to-read/${BOOK.id}`, () => {
      removed = true;

      return noContent();
    });
    await renderApp('/profile');

    await openSection('Knižnica');

    expect(await screen.findByText(BOOK.title)).toBeTruthy();
    expect(screen.getByText('Pridané 2. 11. 2026')).toBeTruthy();

    await press(`Odobrať ${BOOK.title}`);

    expect(
      await screen.findByText('Zatiaľ tu nie je žiadna kniha. Pridaj si knihy, ktoré chceš čítať.'),
    ).toBeTruthy();
    expect(device.api.requestsTo('DELETE', `/v1/me/library/want-to-read/${BOOK.id}`)).toHaveLength(
      1,
    );

    await openSection('Čítam');

    expect(await screen.findByText('Práve nečítaš žiadnu knihu.')).toBeTruthy();

    await openSection('Prečítané');

    expect(await screen.findByText(OTHER_BOOK.title)).toBeTruthy();
    expect(screen.getByText('Dočítané 20. 11. 2026')).toBeTruthy();
    const shelves = device.api
      .requestsTo('GET', '/v1/me/library')
      .map((request) => queryOf(request, 'shelf'));
    expect(shelves).toEqual(['want_to_read', 'want_to_read', 'reading', 'read']);
  });

  it('adds a book to want to read through book search', async () => {
    const device = await signedInReader();
    device.api.on('GET', '/v1/me/library', () => json(200, page([])));
    device.api.on('GET', '/v1/books', () => json(200, { items: [BOOK], nextOffset: null }));
    device.api.on('PUT', `/v1/me/library/want-to-read/${BOOK.id}`, () => noContent());
    await renderApp('/profile');

    await openSection('Knižnica');
    await press('Pridať knihu');
    await fireEvent.changeText(await screen.findByLabelText('Hľadať knihu'), 'princ');
    await press(`Pridať ${BOOK.title}`);

    expect(await screen.findByText('Na poličke')).toBeTruthy();
    expect(queryOf(device.api.requestsTo('GET', '/v1/books')[0], 'q')).toBe('princ');
    expect(device.api.requestsTo('PUT', `/v1/me/library/want-to-read/${BOOK.id}`)).toHaveLength(1);
  });

  it('explains a full want to read shelf', async () => {
    const device = await signedInReader();
    device.api.on('GET', '/v1/books', () => json(200, { items: [BOOK], nextOffset: null }));
    device.api.on('PUT', `/v1/me/library/want-to-read/${BOOK.id}`, () =>
      problem(409, 'want_to_read_limit_reached'),
    );
    await renderApp('/library-add');

    await fireEvent.changeText(await screen.findByLabelText('Hľadať knihu'), 'princ');
    await press(`Pridať ${BOOK.title}`);

    expect(
      await screen.findByText('Na poličke Chcem čítať môže byť najviac 500 kníh.'),
    ).toBeTruthy();
  });

  it('opens the tree of a book I am reading', async () => {
    const device = await signedInReader();
    device.api.on('GET', '/v1/me/library', () =>
      json(
        200,
        page([
          libraryItem({ addedAt: null, readingId: READING_ID, startedAt: '2026-12-01T09:00:00Z' }),
        ]),
      ),
    );
    device.api.on('GET', `/v1/readings/${READING_ID}/tree`, () =>
      json(200, readingTree({ finished: false, finishedAt: null })),
    );
    await renderApp('/profile');

    await openSection('Knižnica');
    await openSection('Čítam');
    await fireEvent.press(await screen.findByRole('button', { name: BOOK.title }));

    expect(await screen.findByText('Mladý strom · Ešte rastie')).toBeTruthy();
  });
});
