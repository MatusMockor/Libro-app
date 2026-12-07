import { describe, expect, it } from '@jest/globals';
import { router } from 'expo-router';
import { act, screen } from 'expo-router/testing-library';
import { bodyOf, HeldResponse, json, networkFailure, problem } from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import {
  BOOK,
  OTHER_BOOK,
  READING_ID,
  readingSession,
  readingTree,
  serveSession,
  SESSION_ID,
  WORK_ID,
} from './reading-fixtures';

const CURRENT = '/v1/reading-sessions/current';

async function deviceWithoutOpenSession() {
  const device = await prepareDevice({ signedIn: true });
  device.api.on('GET', CURRENT, () => problem(404, 'reading_session_not_found'));
  device.api.on('GET', '/v1/me/library', () =>
    json(200, {
      items: [
        {
          workId: WORK_ID,
          book: BOOK,
          addedAt: null,
          readingId: null,
          startedAt: null,
          finishedAt: null,
        },
        {
          workId: OTHER_BOOK.id,
          book: null,
          addedAt: null,
          readingId: null,
          startedAt: null,
          finishedAt: null,
        },
      ],
      nextOffset: null,
    }),
  );

  return device;
}

function shelfItem(book: typeof BOOK | null, workId: string, readingId: string | null = null) {
  return { workId, book, addedAt: null, readingId, startedAt: null, finishedAt: null };
}

describe('read tab', () => {
  it('reopens a recently finished reading to review it', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('GET', CURRENT, () => problem(404, 'reading_session_not_found'));
    device.api.on('GET', '/v1/me/library', (request) =>
      new URL(request.url).searchParams.get('shelf') === 'read'
        ? json(200, { items: [shelfItem(BOOK, WORK_ID, READING_ID)], nextOffset: null })
        : json(200, { items: [], nextOffset: null }),
    );
    device.api.on('GET', `/v1/readings/${READING_ID}/tree`, () => json(200, readingTree([], true)));
    device.api.on('GET', `/v1/readings/${READING_ID}/review`, () =>
      problem(404, 'review_not_found'),
    );
    await renderApp('/read');

    expect(await screen.findByText('Nedávno dočítané')).toBeTruthy();
    await press(`${BOOK.title}, ${BOOK.authors[0]?.name ?? ''}`);

    expect(await screen.findByRole('button', { name: 'Uložiť recenziu' })).toBeTruthy();
    expect(screen).toHavePathname(`/reading-finished/${READING_ID}`);
  });

  it('offers to load the recently finished readings again when they could not be loaded', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('GET', CURRENT, () => problem(404, 'reading_session_not_found'));
    device.api.on('GET', '/v1/me/library', networkFailure, () =>
      json(200, { items: [shelfItem(BOOK, WORK_ID, READING_ID)], nextOffset: null }),
    );
    await renderApp('/read');

    expect(
      await screen.findByText('Nepodarilo sa spojiť so serverom. Skontroluj pripojenie.'),
    ).toBeTruthy();
    await press('Skúsiť znova');

    expect(await screen.findByText(BOOK.title)).toBeTruthy();
    expect(
      screen.queryByText('Nepodarilo sa spojiť so serverom. Skontroluj pripojenie.'),
    ).toBeNull();
  });

  it('stays on the read tab when an open session is found after leaving the picker', async () => {
    const device = await prepareDevice({ signedIn: true });
    const current = new HeldResponse();
    device.api.on('GET', CURRENT, current.respond, () => problem(404, 'reading_session_not_found'));
    device.api.on('GET', '/v1/me/library', () => json(200, { items: [], nextOffset: null }));
    await renderApp('/reading-session');

    await act(async () => {
      router.navigate('/read');
      await Promise.resolve();
    });
    expect(await screen.findByRole('button', { name: 'Začať čítanie' })).toBeTruthy();
    await act(async () => {
      await current.release(json(200, readingSession()));
    });

    expect(screen).toHavePathname('/read');
  });

  it('starts reading when no session is open', async () => {
    await deviceWithoutOpenSession();
    await renderApp('/read');

    await press('Začať čítanie');

    expect(await screen.findByText('Čo dnes čítaš?')).toBeTruthy();
    expect(screen).toHavePathname('/reading-session');
  });

  it('offers to continue an open session', async () => {
    const device = await prepareDevice({ signedIn: true });
    const session = readingSession({ status: 'paused', activeSeconds: 65 });
    device.api.on('GET', CURRENT, () => json(200, session));
    serveSession(device.api, session, readingTree([]));
    await renderApp('/read');

    expect(await screen.findByText('Máš otvorené sedenie.')).toBeTruthy();
    await press('Pokračovať v čítaní');

    expect(await screen.findByText('1:05')).toBeTruthy();
    expect(screen).toHavePathname(`/reading-session/${SESSION_ID}`);
  });

  it('checks the open session again when continuing, so one ended elsewhere is not reopened', async () => {
    const device = await prepareDevice({ signedIn: true });
    const session = readingSession({ status: 'paused', activeSeconds: 65 });
    device.api.on('GET', CURRENT, () => json(200, session));
    serveSession(
      device.api,
      readingSession({ status: 'ended', activeSeconds: 65 }),
      readingTree([]),
    );
    device.api.on('GET', '/v1/me/library', () => json(200, { items: [], nextOffset: null }));
    await renderApp('/read');
    expect(await screen.findByText('Máš otvorené sedenie.')).toBeTruthy();
    device.api.on('GET', CURRENT, () => problem(404, 'reading_session_not_found'));

    await press('Pokračovať v čítaní');

    expect(await screen.findByText('Čo dnes čítaš?')).toBeTruthy();
    expect(screen).toHavePathname('/reading-session');
    expect(screen.queryByText('Sedenie je za tebou')).toBeNull();
  });
});

describe('book picker', () => {
  it('starts a session with a book from the reading shelf', async () => {
    const device = await deviceWithoutOpenSession();
    const session = readingSession();
    device.api.on('POST', '/v1/reading-sessions', () => json(201, session));
    serveSession(device.api, session, readingTree([]));
    await renderApp('/reading-session');

    await press(`${BOOK.title}, ${BOOK.authors[0]?.name ?? ''}`);

    expect(await screen.findByText('Čítaš')).toBeTruthy();
    expect(screen).toHavePathname(`/reading-session/${SESSION_ID}`);
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/reading-sessions')[0])).toEqual({
      workId: WORK_ID,
    });
    const [shelf] = device.api.requestsTo('GET', '/v1/me/library');
    expect(new URL(shelf?.url ?? '').searchParams.get('shelf')).toBe('reading');
    expect(screen.queryByText(OTHER_BOOK.title)).toBeNull();
  });

  it('finds a book in the catalogue and loads more results', async () => {
    const device = await deviceWithoutOpenSession();
    const session = readingSession({ workId: OTHER_BOOK.id });
    device.api.on(
      'GET',
      '/v1/books',
      () => json(200, { items: [BOOK], nextOffset: 20 }),
      () => json(200, { items: [OTHER_BOOK], nextOffset: null }),
    );
    device.api.on('POST', '/v1/reading-sessions', () => json(201, session));
    serveSession(device.api, session, readingTree([]), OTHER_BOOK);
    await renderApp('/reading-session');

    await typeInto('Hľadať knihu', '  kafka ');
    await press('Hľadať');
    await press('Zobraziť ďalšie');
    await press(`${OTHER_BOOK.title}, ${OTHER_BOOK.authors[0]?.name ?? ''}`);

    expect(await screen.findByText('Čítaš')).toBeTruthy();
    expect(await screen.findByRole('header', { name: OTHER_BOOK.title })).toBeTruthy();
    expect(screen.queryByText(BOOK.title)).toBeNull();
    const [first, more] = device.api.requestsTo('GET', '/v1/books');
    expect(new URL(first?.url ?? '').searchParams.get('q')).toBe('kafka');
    expect(new URL(more?.url ?? '').searchParams.get('offset')).toBe('20');
    expect(await bodyOf(device.api.requestsTo('POST', '/v1/reading-sessions')[0])).toEqual({
      workId: OTHER_BOOK.id,
    });
  });

  it('asks for a longer query before searching', async () => {
    const device = await deviceWithoutOpenSession();
    await renderApp('/reading-session');

    await typeInto('Hľadať knihu', 'k');
    await press('Hľadať');

    expect(await screen.findByText('Napíš aspoň 2 znaky.')).toBeTruthy();
    expect(device.api.requestsTo('GET', '/v1/books')).toHaveLength(0);
  });

  it('keeps the results of the latest search when an older one answers late', async () => {
    const device = await deviceWithoutOpenSession();
    let answerFirst: (response: Response) => void = () => undefined;
    const firstAnswer = new Promise<Response>((resolve) => (answerFirst = resolve));
    device.api.on(
      'GET',
      '/v1/books',
      () => firstAnswer,
      () => json(200, { items: [OTHER_BOOK], nextOffset: null }),
    );
    await renderApp('/reading-session');

    await typeInto('Hľadať knihu', 'malý');
    await press('Hľadať');
    await typeInto('Hľadať knihu', 'proces');
    await press('Hľadať');
    expect(await screen.findByText(OTHER_BOOK.title)).toBeTruthy();
    answerFirst(json(200, { items: [{ ...BOOK, title: 'Neskorý výsledok' }], nextOffset: null }));
    await act(async () => {
      await firstAnswer;
    });

    expect(screen.getByText(OTHER_BOOK.title)).toBeTruthy();
    expect(screen.queryByText('Neskorý výsledok')).toBeNull();
  });

  it('refuses a query longer than the catalogue accepts', async () => {
    const device = await deviceWithoutOpenSession();
    await renderApp('/reading-session');

    await typeInto('Hľadať knihu', 'a'.repeat(101));
    await press('Hľadať');

    expect(await screen.findByText('Hľadaný text môže mať najviac 100 znakov.')).toBeTruthy();
    expect(device.api.requestsTo('GET', '/v1/books')).toHaveLength(0);
  });

  it('restores the open session instead of showing the picker', async () => {
    const device = await prepareDevice({ signedIn: true });
    const session = readingSession({ status: 'paused', activeSeconds: 3725 });
    device.api.on('GET', CURRENT, () => json(200, session));
    serveSession(device.api, session, readingTree([]));
    await renderApp('/reading-session');

    expect(await screen.findByText('1:02:05')).toBeTruthy();
    expect(screen).toHavePathname(`/reading-session/${SESSION_ID}`);
    expect(device.api.requestsTo('GET', '/v1/me/library')).toHaveLength(0);
  });

  it('opens the session that is already open when starting another one', async () => {
    const device = await deviceWithoutOpenSession();
    const session = readingSession();
    device.api.on(
      'GET',
      CURRENT,
      () => problem(404, 'reading_session_not_found'),
      () => json(200, session),
    );
    device.api.on('POST', '/v1/reading-sessions', () =>
      problem(409, 'reading_session_already_open'),
    );
    serveSession(device.api, session, readingTree([]));
    await renderApp('/reading-session');

    await press(`${BOOK.title}, ${BOOK.authors[0]?.name ?? ''}`);

    expect(await screen.findByText('Čítaš')).toBeTruthy();
    expect(screen).toHavePathname(`/reading-session/${SESSION_ID}`);
  });

  it('shows a book that is gone from the catalogue', async () => {
    const device = await deviceWithoutOpenSession();
    device.api.on('POST', '/v1/reading-sessions', () => problem(404, 'book_not_found'));
    await renderApp('/reading-session');

    await press(`${BOOK.title}, ${BOOK.authors[0]?.name ?? ''}`);

    expect(await screen.findByText('Túto knihu sme v katalógu nenašli.')).toBeTruthy();
    expect(screen).toHavePathname('/reading-session');
  });

  it('pages through a long reading shelf, also past a page of books no longer in the catalogue', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('GET', CURRENT, () => problem(404, 'reading_session_not_found'));
    device.api.on(
      'GET',
      '/v1/me/library',
      () => json(200, { items: [shelfItem(null, OTHER_BOOK.id)], nextOffset: 50 }),
      () => json(200, { items: [shelfItem(BOOK, WORK_ID)], nextOffset: null }),
    );
    await renderApp('/reading-session');

    await press('Zobraziť ďalšie');

    expect(await screen.findByText(BOOK.title)).toBeTruthy();
    expect(screen.queryByText('Zatiaľ nemáš rozčítanú knihu. Nájdi ju vyhľadávaním.')).toBeNull();
    const [, more] = device.api.requestsTo('GET', '/v1/me/library');
    expect(new URL(more?.url ?? '').searchParams.get('offset')).toBe('50');
  });

  it('loads more results of a new search while more results of an old one are still pending', async () => {
    const device = await deviceWithoutOpenSession();
    const oldMore = new HeldResponse();
    device.api.on(
      'GET',
      '/v1/books',
      () => json(200, { items: [BOOK], nextOffset: 20 }),
      oldMore.respond,
      () => json(200, { items: [BOOK], nextOffset: 20 }),
      () => json(200, { items: [OTHER_BOOK], nextOffset: null }),
    );
    await renderApp('/reading-session');

    await typeInto('Hľadať knihu', 'malý');
    await press('Hľadať');
    await press('Zobraziť ďalšie');
    await typeInto('Hľadať knihu', 'proces');
    await press('Hľadať');
    await press('Zobraziť ďalšie');

    expect(await screen.findByText(OTHER_BOOK.title)).toBeTruthy();
    const queries = device.api
      .requestsTo('GET', '/v1/books')
      .map((request) => new URL(request.url).searchParams.get('q'));
    expect(queries).toEqual(['malý', 'malý', 'proces', 'proces']);
  });

  it('counts the query length in code points like the catalogue does', async () => {
    const device = await deviceWithoutOpenSession();
    device.api.on('GET', '/v1/books', () => json(200, { items: [], nextOffset: null }));
    await renderApp('/reading-session');

    await typeInto('Hľadať knihu', '𝄞');
    await press('Hľadať');
    expect(await screen.findByText('Napíš aspoň 2 znaky.')).toBeTruthy();
    await typeInto('Hľadať knihu', '𝄞'.repeat(101));
    await press('Hľadať');
    expect(await screen.findByText('Hľadaný text môže mať najviac 100 znakov.')).toBeTruthy();
    await typeInto('Hľadať knihu', '𝄞'.repeat(100));
    await press('Hľadať');

    expect(await screen.findByText('Nenašli sme žiadnu knihu. Skús iné slová.')).toBeTruthy();
    expect(device.api.requestsTo('GET', '/v1/books')).toHaveLength(1);
  });
});
