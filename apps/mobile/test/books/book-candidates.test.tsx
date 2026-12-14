import { describe, expect, it } from '@jest/globals';
import { router } from 'expo-router';
import { act, fireEvent, screen, waitFor } from 'expo-router/testing-library';
import { bookLabelOf } from '../../src/components/reading/book-text';
import { bodyOf, json, noContent, problem } from '../support/fake-api';
import { heldResponse } from '../support/held-response';
import { press, settleApp, typeInto } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import {
  BOOK as PROFILE_BOOK,
  OTHER_BOOK as PROFILE_OTHER_BOOK,
  ownProfile,
  page,
  servesOwnProfile,
} from '../profile/profile-fixtures';
import {
  BOOK as READING_BOOK,
  readingSession,
  readingTree,
  serveSession,
  WORK_ID as READING_WORK_ID,
} from '../reading/reading-fixtures';

const HOBBIT_ISBN = '9780618134700';
const HOBBIT_WORK_ID = '5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a';

const HOBBIT_CANDIDATE = {
  isbn13: HOBBIT_ISBN,
  title: 'The Hobbit',
  authors: [{ name: 'J.R.R. Tolkien' }],
  language: 'en',
  publishedYear: 2002,
};

const HOBBIT_BOOK = {
  id: HOBBIT_WORK_ID,
  title: 'The Hobbit',
  authors: [{ id: '2b3c4d5e-6f70-4a81-9b2c-3d4e5f607182', name: 'J.R.R. Tolkien' }],
};

const CANDIDATES = '/v1/books/candidates';
const BY_ISBN = `/v1/books/by-isbn/${HOBBIT_ISBN}`;

function localBook(index: number) {
  return {
    id: `0a1b2c3d-4e5f-4a6b-8c7d-8e9f0a1b2c${String(index).padStart(2, '0')}`,
    title: `Hobbitia ${String(index)}`,
    authors: [],
  };
}

async function libraryAdd() {
  const device = await prepareDevice({ signedIn: true });
  servesOwnProfile(device.api);
  device.api.on('GET', '/v1/books', () => json(200, page([])));
  await renderApp('/library-add');

  return device;
}

async function searchBooks(query: string): Promise<void> {
  await fireEvent.changeText(await screen.findByLabelText('Hľadať knihu'), query);
}

describe('books from Open Library', () => {
  it('offers them after a search with few results and adds a picked one to the shelf', async () => {
    const device = await libraryAdd();
    device.api.on('GET', CANDIDATES, () => json(200, { items: [HOBBIT_CANDIDATE] }));
    device.api.on('GET', BY_ISBN, () => json(200, { ...HOBBIT_BOOK, editions: [] }));
    device.api.on('PUT', `/v1/me/library/want-to-read/${HOBBIT_WORK_ID}`, () => noContent());

    await searchBooks('hobbit');
    expect(await screen.findByText('Ďalšie knihy z Open Library')).toBeTruthy();
    expect(screen.getByText('J.R.R. Tolkien')).toBeTruthy();
    expect(screen.getByText('EN · 2002')).toBeTruthy();
    await press('Pridať The Hobbit');

    expect(await screen.findByText('Na poličke')).toBeTruthy();
    const searches = device.api.requestsTo('GET', CANDIDATES);
    expect(searches).toHaveLength(1);
    expect(new URL(searches[0]?.url ?? 'http://api.test').searchParams.get('q')).toBe('hobbit');
    expect(device.api.requestsTo('GET', BY_ISBN)).toHaveLength(1);
    expect(
      device.api.requestsTo('PUT', `/v1/me/library/want-to-read/${HOBBIT_WORK_ID}`),
    ).toHaveLength(1);
  });

  it('asks for them only on request when the catalogue found enough books', async () => {
    const device = await prepareDevice({ signedIn: true });
    servesOwnProfile(device.api);
    device.api.on('GET', '/v1/books', () =>
      json(200, page([0, 1, 2, 3, 4].map((index) => localBook(index)))),
    );
    device.api.on('GET', CANDIDATES, () => json(200, { items: [HOBBIT_CANDIDATE] }));
    await renderApp('/library-add');

    await searchBooks('hobbit');
    expect(await screen.findByText('Hobbitia 4')).toBeTruthy();
    expect(device.api.requestsTo('GET', CANDIDATES)).toHaveLength(0);
    await press('Hľadať aj v Open Library');

    expect(await screen.findByText('The Hobbit')).toBeTruthy();
    expect(device.api.requestsTo('GET', CANDIDATES)).toHaveLength(1);
  });

  it('keeps the catalogue results and offers a retry when Open Library is unavailable', async () => {
    const device = await prepareDevice({ signedIn: true });
    servesOwnProfile(device.api);
    device.api.on('GET', '/v1/books', () => json(200, page([localBook(1)])));
    device.api.on(
      'GET',
      CANDIDATES,
      () => problem(503, 'catalogue_source_unavailable'),
      () => json(200, { items: [HOBBIT_CANDIDATE] }),
    );
    await renderApp('/library-add');

    await searchBooks('hobbit');
    expect(
      await screen.findByText('Open Library teraz neodpovedá. Skús to o chvíľu.'),
    ).toBeTruthy();
    expect(screen.getByText('Hobbitia 1')).toBeTruthy();
    await press('Skúsiť znova');

    expect(await screen.findByText('The Hobbit')).toBeTruthy();
  });

  it('shows nothing of them when the server has no catalogue source', async () => {
    const device = await libraryAdd();
    const search = heldResponse();
    device.api.on('GET', CANDIDATES, search.responder);

    await searchBooks('hobbit');
    expect(await screen.findByText('Ďalšie knihy z Open Library')).toBeTruthy();
    search.release(problem(503, 'no_active_catalogue_sources'));
    await waitFor(() => {
      expect(screen.queryByText('Ďalšie knihy z Open Library')).toBeNull();
    });

    expect(screen.getByText('Žiadnu takú knihu sme nenašli.')).toBeTruthy();
    expect(device.api.requestsTo('GET', CANDIDATES)).toHaveLength(1);
    expect(screen.queryByLabelText('Načítavam')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Hľadať aj v Open Library' })).toBeNull();
  });

  it('says when no book of Open Library matches', async () => {
    const device = await libraryAdd();
    device.api.on('GET', CANDIDATES, () => json(200, { items: [] }));

    await searchBooks('hobbit');

    expect(await screen.findByText('Ani v Open Library sme takú knihu nenašli.')).toBeTruthy();
  });

  it('explains a picked book that could not be added to the catalogue', async () => {
    const device = await libraryAdd();
    const adoption = heldResponse();
    device.api.on('GET', CANDIDATES, () => json(200, { items: [HOBBIT_CANDIDATE] }));
    device.api.on('GET', BY_ISBN, adoption.responder);

    await searchBooks('hobbit');
    await press('Pridať The Hobbit');
    expect(await screen.findByRole('button', { name: 'Pridať The Hobbit' })).toBeDisabled();
    adoption.release(problem(404, 'book_not_found'));

    expect(
      await screen.findByText('Túto knihu sa nepodarilo pridať do katalógu. Skús inú.'),
    ).toBeTruthy();
    expect(device.api.paths()).not.toContain(`PUT /v1/me/library/want-to-read/${HOBBIT_WORK_ID}`);
  });

  it('starts reading a picked book in the reading session picker', async () => {
    const device = await prepareDevice({ signedIn: true });
    const session = readingSession({ workId: HOBBIT_WORK_ID });
    device.api.on('GET', '/v1/reading-sessions/current', () =>
      problem(404, 'reading_session_not_found'),
    );
    device.api.on('GET', '/v1/me/library', () => json(200, page([])));
    device.api.on('GET', '/v1/books', () => json(200, page([])));
    device.api.on('GET', CANDIDATES, () => json(200, { items: [HOBBIT_CANDIDATE] }));
    device.api.on('GET', BY_ISBN, () => json(200, { ...HOBBIT_BOOK, editions: [] }));
    device.api.on('POST', '/v1/reading-sessions', () => json(201, session));
    serveSession(device.api, session, readingTree([]), HOBBIT_BOOK);
    await renderApp('/reading-session');

    await typeInto('Hľadať knihu', 'hobbit');
    await press('Hľadať');
    await press('Vybrať knihu The Hobbit');

    expect(await screen.findByText('Čítaš')).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/reading-sessions')[0])).toEqual({
      workId: HOBBIT_WORK_ID,
    });
  });

  it('locks the catalogue results while a picked book is being added to the catalogue', async () => {
    const device = await prepareDevice({ signedIn: true });
    const adoption = heldResponse();
    servesOwnProfile(device.api);
    device.api.on('GET', '/v1/books', () => json(200, page([localBook(1)])));
    device.api.on('GET', CANDIDATES, () => json(200, { items: [HOBBIT_CANDIDATE] }));
    device.api.on('GET', BY_ISBN, adoption.responder);
    device.api.on('PUT', `/v1/me/library/want-to-read/${HOBBIT_WORK_ID}`, () => noContent());
    await renderApp('/library-add');

    await searchBooks('hobbit');
    await press('Pridať The Hobbit');

    expect(await screen.findByRole('button', { name: 'Pridať Hobbitia 1' })).toBeDisabled();
    adoption.release(json(200, { ...HOBBIT_BOOK, editions: [] }));
    expect(await screen.findByText('Na poličke')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pridať Hobbitia 1' })).toBeEnabled();
  });

  it('adds nothing when the reader left while the picked book was being added to the catalogue', async () => {
    const device = await libraryAdd();
    const adoption = heldResponse();
    device.api.on('GET', CANDIDATES, () => json(200, { items: [HOBBIT_CANDIDATE] }));
    device.api.on('GET', BY_ISBN, adoption.responder);
    device.api.on('PUT', `/v1/me/library/want-to-read/${HOBBIT_WORK_ID}`, () => noContent());

    await searchBooks('hobbit');
    await press('Pridať The Hobbit');
    await press('Späť');
    await screen.findByRole('button', { name: 'Upraviť profil' });
    adoption.release(json(200, { ...HOBBIT_BOOK, editions: [] }));
    await settleApp();

    expect(device.api.requestsTo('GET', BY_ISBN)).toHaveLength(1);
    expect(device.api.paths()).not.toContain(`PUT /v1/me/library/want-to-read/${HOBBIT_WORK_ID}`);
  });

  it('adds a picked top book to the current draft, not to the one of the tap', async () => {
    const device = await prepareDevice({ signedIn: true });
    const adoption = heldResponse();
    servesOwnProfile(device.api, { topBooks: [PROFILE_BOOK, PROFILE_OTHER_BOOK] });
    device.api.on('GET', '/v1/me/forest', () => json(200, page([])));
    device.api.on('GET', '/v1/books', () => json(200, page([])));
    device.api.on('GET', CANDIDATES, () => json(200, { items: [HOBBIT_CANDIDATE] }));
    device.api.on('GET', BY_ISBN, adoption.responder);
    device.api.on('PATCH', '/v1/me/profile', () => json(200, ownProfile()));
    await renderApp('/profile-edit');

    await press('Pridať knihu');
    await typeInto('Hľadať knihu', 'hobbit');
    await press('Pridať The Hobbit medzi obľúbené');
    await press(`Odobrať ${PROFILE_OTHER_BOOK.title}`);
    adoption.release(json(200, { ...HOBBIT_BOOK, editions: [] }));
    expect(await screen.findByRole('button', { name: 'Odobrať The Hobbit' })).toBeTruthy();
    await press('Uložiť');

    expect(await screen.findByRole('button', { name: 'Upraviť profil' })).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('PATCH', '/v1/me/profile')[0])).toEqual({
      topBookIds: [PROFILE_BOOK.id, HOBBIT_WORK_ID],
    });
  });

  it('starts nothing when another screen covers the picker while the book is being added', async () => {
    const device = await prepareDevice({ signedIn: true });
    const adoption = heldResponse();
    device.api.on('GET', '/v1/reading-sessions/current', () =>
      problem(404, 'reading_session_not_found'),
    );
    device.api.on('GET', '/v1/me/library', () =>
      json(
        200,
        page([
          {
            workId: READING_WORK_ID,
            book: READING_BOOK,
            addedAt: null,
            readingId: null,
            startedAt: null,
            finishedAt: null,
          },
        ]),
      ),
    );
    device.api.on('GET', '/v1/books', () => json(200, page([])));
    device.api.on('GET', CANDIDATES, () => json(200, { items: [HOBBIT_CANDIDATE] }));
    device.api.on('GET', BY_ISBN, adoption.responder);
    device.api.on('POST', '/v1/reading-sessions', () =>
      json(201, readingSession({ workId: HOBBIT_WORK_ID })),
    );
    await renderApp('/reading-session');

    await typeInto('Hľadať knihu', 'hobbit');
    await press('Hľadať');
    await press('Vybrať knihu The Hobbit');
    expect(await screen.findByRole('button', { name: bookLabelOf(READING_BOOK) })).toBeDisabled();
    await act(async () => {
      router.push('/settings');
      await Promise.resolve();
    });
    expect(screen).toHavePathname('/settings');
    adoption.release(json(200, { ...HOBBIT_BOOK, editions: [] }));
    await settleApp();

    expect(device.api.requestsTo('GET', BY_ISBN)).toHaveLength(1);
    expect(device.api.requestsTo('POST', '/v1/reading-sessions')).toHaveLength(0);
  });
});
