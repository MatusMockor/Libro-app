import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { router } from 'expo-router';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { AppState, type AppStateStatus } from 'react-native';
import { bodyOf, HeldResponse, json, networkFailure, problem } from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import { prepareDevice, renderApp, type Device } from '../support/test-app';
import {
  BOOK,
  checkpoint,
  COUNTED_SESSION,
  READING_ID,
  readingSession,
  readingTree,
  serveSession,
  SESSION_ID,
} from './reading-fixtures';

const SESSION_PATH = `/reading-session/${SESSION_ID}`;
const API_SESSION = `/v1/reading-sessions/${SESSION_ID}`;
const TREE = `/v1/readings/${READING_ID}/tree`;

async function openSession(overrides: Parameters<typeof readingSession>[0] = {}): Promise<Device> {
  const device = await prepareDevice({ signedIn: true });
  serveSession(device.api, readingSession(overrides), readingTree([COUNTED_SESSION]));
  await renderApp(SESSION_PATH);
  expect(await screen.findByText(BOOK.title)).toBeTruthy();

  return device;
}

type AppStateListener = (state: AppStateStatus) => void;

const addAppStateListener = jest.spyOn(AppState, 'addEventListener');
const subscribeToAppState = addAppStateListener.getMockImplementation();

afterEach(() => {
  if (subscribeToAppState !== undefined) {
    addAppStateListener.mockImplementation(subscribeToAppState);
  }
});

function watchForeground(): () => Promise<void> {
  const listeners = new Set<AppStateListener>();
  addAppStateListener.mockImplementation((_type, listener) => {
    const subscribed = listener as AppStateListener;
    listeners.add(subscribed);

    return {
      remove: () => {
        listeners.delete(subscribed);
      },
    };
  });

  return async () => {
    await act(async () => {
      listeners.forEach((listener) => {
        listener('active');
      });
      await Promise.resolve();
    });
  };
}

const SLOW_PART = {
  id: '5a5a5a5a-5a5a-4a5a-8a5a-5a5a5a5a5a5a',
  kind: 'slow' as const,
  fromPage: 12,
  toPage: 30,
  createdAt: '2026-12-07T08:20:00.000Z',
};

describe('reading session', () => {
  it('shows the book, the time measured by the server, the page and the tree', async () => {
    await openSession({ status: 'paused', activeSeconds: 754, checkpoints: [checkpoint(41)] });

    expect(screen.getByText('Pauza')).toBeTruthy();
    expect(screen.getByText('12:34')).toBeTruthy();
    expect(screen.getByText('Strana 41')).toBeTruthy();
    expect(screen.getByRole('image', { name: 'Strom: malý stromček' })).toBeTruthy();
    expect(
      screen.getByText(
        'Strom porastie, keď sedenie ukončíš. Započíta sa, ak trvá aspoň 5 minút a zapíšeš v ňom stranu.',
      ),
    ).toBeTruthy();
  });

  it('pauses and resumes through the server', async () => {
    const device = await openSession();
    device.api.on('POST', `${API_SESSION}/pause`, () =>
      json(200, readingSession({ status: 'paused', activeSeconds: 300 })),
    );
    device.api.on('POST', `${API_SESSION}/resume`, () =>
      json(200, readingSession({ status: 'active', activeSeconds: 300 })),
    );

    await press('Pauza');
    expect(await screen.findByText('5:00')).toBeTruthy();
    await press('Pokračovať');

    expect(await screen.findByText('Čítaš')).toBeTruthy();
    expect(device.api.paths()).toEqual(
      expect.arrayContaining([`POST ${API_SESSION}/pause`, `POST ${API_SESSION}/resume`]),
    );
  });

  it('records the page as a checkpoint', async () => {
    const device = await openSession();
    device.api.on('POST', `${API_SESSION}/checkpoints`, () => json(201, checkpoint(42)));

    await typeInto('Strana, na ktorej si', '42');
    await press('Zapísať stranu');

    expect(await screen.findByText('Strana 42')).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', `${API_SESSION}/checkpoints`)[0])).toEqual({
      page: 42,
    });
  });

  it('checks the page before sending it', async () => {
    const device = await openSession();

    await typeInto('Strana, na ktorej si', '0');
    await press('Zapísať stranu');

    expect(await screen.findByText('Zadaj stranu ako celé číslo od 1 do 100 000.')).toBeTruthy();
    expect(device.api.requestsTo('POST', `${API_SESSION}/checkpoints`)).toHaveLength(0);
  });

  it('marks a part of the book', async () => {
    const device = await openSession({ checkpoints: [checkpoint(12)] });
    device.api.on('POST', `${API_SESSION}/marked-parts`, () =>
      json(201, {
        id: '5a5a5a5a-5a5a-4a5a-8a5a-5a5a5a5a5a5a',
        kind: 'slow',
        fromPage: 12,
        toPage: 30,
        createdAt: '2026-12-07T08:20:00.000Z',
      }),
    );

    await press('Označiť časť');
    await fireEvent.press(screen.getByRole('radio', { name: 'Pomalá' }));
    await typeInto('Po stranu', '30');
    await press('Uložiť označenie');

    expect(await screen.findByText('Pomalá: strany 12 až 30')).toBeTruthy();
    expect(await bodyOf(device.api.requestsTo('POST', `${API_SESSION}/marked-parts`)[0])).toEqual({
      kind: 'slow',
      fromPage: 12,
      toPage: 30,
    });
  });

  it('refuses a part that ends before it starts', async () => {
    const device = await openSession({ checkpoints: [checkpoint(50)] });

    await press('Označiť časť');
    await typeInto('Po stranu', '20');
    await press('Uložiť označenie');

    expect(await screen.findByText('Posledná strana nemôže byť pred prvou.')).toBeTruthy();
    expect(device.api.requestsTo('POST', `${API_SESSION}/marked-parts`)).toHaveLength(0);
  });

  it('shows the current state when the session changed meanwhile', async () => {
    const device = await openSession();
    device.api.on('POST', `${API_SESSION}/pause`, () => problem(409, 'invalid_session_transition'));
    device.api.on('GET', API_SESSION, () =>
      json(200, readingSession({ status: 'paused', activeSeconds: 61 })),
    );

    await press('Pauza');

    expect(
      await screen.findByText('Sedenie sa medzitým zmenilo. Ukazujeme jeho aktuálny stav.'),
    ).toBeTruthy();
    expect(await screen.findByText('1:01')).toBeTruthy();
  });

  it('shows the summary when the session turns out to be ended meanwhile', async () => {
    const device = await openSession();
    device.api.on('POST', `${API_SESSION}/checkpoints`, () =>
      problem(409, 'reading_session_ended'),
    );
    device.api.on('GET', API_SESSION, () =>
      json(200, readingSession({ status: 'ended', activeSeconds: 1200 })),
    );

    await typeInto('Strana, na ktorej si', '42');
    await press('Zapísať stranu');

    expect(await screen.findByText('Sedenie je za tebou')).toBeTruthy();
    expect(screen.getByText('Sedenie už skončilo.')).toBeTruthy();
    expect(screen.getByText('20 min')).toBeTruthy();
    expect(screen.getByRole('image', { name: 'Strom: malý stromček' })).toBeTruthy();
    expect(device.api.requestsTo('GET', TREE)).toHaveLength(2);
  });

  it('ends the session and shows what grew', async () => {
    const device = await prepareDevice({ signedIn: true });
    const session = readingSession({ checkpoints: [checkpoint(31, 1), checkpoint(58, 2)] });
    serveSession(device.api, session, readingTree([COUNTED_SESSION]));
    device.api.on(
      'GET',
      TREE,
      () => json(200, readingTree([COUNTED_SESSION])),
      () =>
        json(
          200,
          readingTree([
            COUNTED_SESSION,
            {
              activeSeconds: 1500,
              checkpoints: [{ page: 31 }, { page: 58 }],
              markedParts: [{ kind: 'good', fromPage: 40, toPage: 45 }],
            },
          ]),
        ),
    );
    device.api.on('POST', `${API_SESSION}/end`, () =>
      json(
        200,
        readingSession({
          status: 'ended',
          activeSeconds: 1500,
          endedAt: '2026-12-07T08:30:00.000Z',
          checkpoints: session.checkpoints,
        }),
      ),
    );
    await renderApp(SESSION_PATH);

    await press('Ukončiť sedenie');
    await press('Áno, ukončiť');

    expect(await screen.findByText('Sedenie je za tebou')).toBeTruthy();
    expect(screen.getByText('25 min')).toBeTruthy();
    expect(screen.getByText('prvá zapísaná 31, posledná 58')).toBeTruthy();
    expect(screen.getByText('1 vetva')).toBeTruthy();
    expect(screen.getByText('1 kvet')).toBeTruthy();
    expect(screen.getByRole('image', { name: 'Strom: malý stromček' })).toBeTruthy();
  });

  it('says calmly when a short session did not grow the tree', async () => {
    const device = await prepareDevice({ signedIn: true });
    serveSession(device.api, readingSession(), readingTree([COUNTED_SESSION]));
    device.api.on('POST', `${API_SESSION}/end`, () =>
      json(200, readingSession({ status: 'ended', activeSeconds: 40 })),
    );
    await renderApp(SESSION_PATH);

    await press('Ukončiť sedenie');
    await press('Áno, ukončiť');

    expect(await screen.findByText('menej ako minúta')).toBeTruthy();
    expect(screen.getByText('bez zapísanej strany')).toBeTruthy();
    expect(
      screen.getByText(
        'Strom tentoraz nerástol. Rastie zo sedení, ktoré trvajú aspoň 5 minút a majú zapísanú stranu.',
      ),
    ).toBeTruthy();
  });

  it('keeps reading when ending is not confirmed', async () => {
    const device = await openSession();

    await press('Ukončiť sedenie');
    await press('Čítať ďalej');

    expect(await screen.findByRole('button', { name: 'Ukončiť sedenie' })).toBeTruthy();
    expect(device.api.requestsTo('POST', `${API_SESSION}/end`)).toHaveLength(0);
  });

  it('keeps the confirmation while the session is being ended', async () => {
    const device = await openSession();
    const ended = new HeldResponse();
    device.api.on('POST', `${API_SESSION}/end`, ended.respond);

    await press('Ukončiť sedenie');
    await press('Áno, ukončiť');

    expect(screen.getByRole('button', { name: 'Čítať ďalej' })).toBeDisabled();
    await act(async () => {
      await ended.release(problem(409, 'invalid_session_transition'));
    });
    expect(screen.getByRole('button', { name: 'Čítať ďalej' })).toBeEnabled();
  });

  it('closes the screen while the session keeps running', async () => {
    const device = await openSession();
    device.api.on('GET', '/v1/reading-sessions/current', () => json(200, readingSession()));

    await press('Zavrieť');

    expect(await screen.findByRole('button', { name: 'Pokračovať v čítaní' })).toBeTruthy();
    expect(screen).toHavePathname('/read');
    expect(device.api.paths().filter((path) => path.startsWith('POST'))).toEqual([]);
  });

  it('offers a retry when the session cannot be loaded', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('GET', API_SESSION, () => problem(404, 'reading_session_not_found'));
    await renderApp(SESSION_PATH);

    expect(await screen.findByText('Toto sedenie sme nenašli.')).toBeTruthy();
    serveSession(device.api, readingSession(), readingTree([]));
    await press('Skúsiť znova');

    expect(await screen.findByText(BOOK.title)).toBeTruthy();
  });

  it('shows the summary as soon as the session ended, while the tree still grows', async () => {
    const device = await openSession();
    const tree = new HeldResponse();
    device.api.on('GET', TREE, tree.respond);
    device.api.on('POST', `${API_SESSION}/end`, () =>
      json(200, readingSession({ status: 'ended', activeSeconds: 1500 })),
    );

    await press('Ukončiť sedenie');
    await press('Áno, ukončiť');

    expect(await screen.findByText('Sedenie je za tebou')).toBeTruthy();
    expect(screen.getByText('25 min')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pauza' })).toBeNull();
    await act(async () => {
      await tree.release(json(200, readingTree([COUNTED_SESSION])));
    });

    expect(await screen.findByRole('image', { name: 'Strom: malý stromček' })).toBeTruthy();
  });

  it('offers the session controls while the book and the tree still load', async () => {
    const device = await prepareDevice({ signedIn: true });
    const book = new HeldResponse();
    const tree = new HeldResponse();
    device.api.on('GET', API_SESSION, () => json(200, readingSession()));
    device.api.on('GET', `/v1/books/${BOOK.id}`, book.respond);
    device.api.on('GET', TREE, tree.respond);
    device.api.on('POST', `${API_SESSION}/pause`, () =>
      json(200, readingSession({ status: 'paused', activeSeconds: 90 })),
    );
    await renderApp(SESSION_PATH);

    await press('Pauza');

    expect(await screen.findByText('1:30')).toBeTruthy();
    await act(async () => {
      await book.release(json(200, { ...BOOK, editions: [] }));
      await tree.release(json(200, readingTree([])));
    });
    expect(await screen.findByText(BOOK.title)).toBeTruthy();
  });

  it('offers to load the tree again when it could not be loaded', async () => {
    const device = await prepareDevice({ signedIn: true });
    serveSession(device.api, readingSession(), readingTree([]));
    device.api.on('GET', TREE, networkFailure, () => json(200, readingTree([COUNTED_SESSION])));
    await renderApp(SESSION_PATH);

    expect(
      await screen.findByText('Nepodarilo sa spojiť so serverom. Skontroluj pripojenie.'),
    ).toBeTruthy();
    await press('Skúsiť znova');

    expect(await screen.findByRole('image', { name: 'Strom: malý stromček' })).toBeTruthy();
  });

  it('says the shown state may be old when the session cannot be read again after a conflict', async () => {
    const device = await openSession();
    device.api.on('POST', `${API_SESSION}/pause`, () => problem(409, 'invalid_session_transition'));
    device.api.on('GET', API_SESSION, networkFailure, () =>
      json(200, readingSession({ status: 'ended', activeSeconds: 600 })),
    );

    await press('Pauza');

    expect(
      await screen.findByText(
        'Nepodarilo sa overiť, v akom stave je sedenie. Údaje nižšie nemusia byť aktuálne.',
      ),
    ).toBeTruthy();
    await press('Obnoviť sedenie');

    expect(await screen.findByText('Sedenie je za tebou')).toBeTruthy();
    expect(
      screen.queryByText(
        'Nepodarilo sa overiť, v akom stave je sedenie. Údaje nižšie nemusia byť aktuálne.',
      ),
    ).toBeNull();
  });

  it('keeps a session with an unknown status read-only', async () => {
    const device = await openSession({
      status: 'archived' as unknown as ReturnType<typeof readingSession>['status'],
    });
    device.api.on('GET', API_SESSION, () => json(200, readingSession({ status: 'paused' })));

    expect(
      screen.getByText(
        'Toto sedenie je v stave, ktorý táto verzia aplikácie nepozná. Obnov ho, prípadne aktualizuj aplikáciu.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pauza' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Ukončiť sedenie' })).toBeNull();
    expect(screen.queryByLabelText('Strana, na ktorej si')).toBeNull();
    await press('Obnoviť sedenie');

    expect(await screen.findByRole('button', { name: 'Pokračovať' })).toBeTruthy();
  });

  it('locks the page field while the page is being saved', async () => {
    const device = await openSession();
    const saved = new HeldResponse();
    device.api.on('POST', `${API_SESSION}/checkpoints`, saved.respond);

    await typeInto('Strana, na ktorej si', '42');
    await press('Zapísať stranu');

    expect(screen.getByLabelText('Strana, na ktorej si').props.editable).toBe(false);
    await act(async () => {
      await saved.release(problem(409, 'reading_session_limit_reached'));
    });
    expect(
      await screen.findByText('Do tohto sedenia sa už viac nezmestí. Začni nové sedenie.'),
    ).toBeTruthy();
    expect(screen.getByLabelText('Strana, na ktorej si').props.editable).toBe(true);
    expect(screen.getByLabelText('Strana, na ktorej si').props.value).toBe('42');
  });

  it('labels the first and the last recorded page when the reader went back', async () => {
    const device = await prepareDevice({ signedIn: true });
    serveSession(
      device.api,
      readingSession({
        status: 'ended',
        activeSeconds: 600,
        checkpoints: [checkpoint(1, 1), checkpoint(30, 2), checkpoint(1, 3)],
      }),
      readingTree([COUNTED_SESSION]),
    );
    await renderApp(SESSION_PATH);

    expect(await screen.findByText('prvá zapísaná 1, posledná 1')).toBeTruthy();
  });

  it('shows only the session of the current route when the route changes meanwhile', async () => {
    const otherId = '3e0f9a8b-7c6d-4e5f-9a0b-1c2d3e4f5a62';
    const device = await openSession();
    const pause = new HeldResponse();
    device.api.on('POST', `${API_SESSION}/pause`, pause.respond);
    serveSession(
      device.api,
      readingSession({ id: otherId, status: 'active', activeSeconds: 0 }),
      readingTree([]),
    );

    await press('Pauza');
    await act(async () => {
      router.setParams({ sessionId: otherId });
      await Promise.resolve();
    });
    expect(await screen.findByText('Čítaš')).toBeTruthy();
    await act(async () => {
      await pause.release(json(200, readingSession({ status: 'paused', activeSeconds: 4000 })));
    });

    expect(screen.getByText('Čítaš')).toBeTruthy();
    expect(screen.queryByText('1:06:40')).toBeNull();
    expect(screen).toHavePathname(`/reading-session/${otherId}`);
  });

  it('shows the state of the latest re-read when an older one answers later', async () => {
    const foreground = watchForeground();
    const device = await openSession();
    const older = new HeldResponse();
    const newer = new HeldResponse();
    device.api.on('GET', API_SESSION, older.respond, newer.respond);

    await foreground();
    await foreground();
    await act(async () => {
      await older.release(json(200, readingSession({ status: 'active', activeSeconds: 30 })));
    });
    await act(async () => {
      await newer.release(json(200, readingSession({ status: 'ended', activeSeconds: 1200 })));
    });

    expect(await screen.findByText('Sedenie je za tebou')).toBeTruthy();
    expect(screen.getByText('20 min')).toBeTruthy();
  });

  it('shows a marked part once when a re-read already brought it', async () => {
    const foreground = watchForeground();
    const device = await openSession({ checkpoints: [checkpoint(12)] });
    const saved = new HeldResponse();
    device.api.on('POST', `${API_SESSION}/marked-parts`, saved.respond);
    device.api.on('GET', API_SESSION, () =>
      json(200, readingSession({ checkpoints: [checkpoint(12)], markedParts: [SLOW_PART] })),
    );

    await press('Označiť časť');
    await fireEvent.press(screen.getByRole('radio', { name: 'Pomalá' }));
    await typeInto('Po stranu', '30');
    await press('Uložiť označenie');
    await foreground();
    expect(await screen.findByText('Pomalá: strany 12 až 30')).toBeTruthy();
    await act(async () => {
      await saved.release(json(201, SLOW_PART));
    });

    expect(screen.getAllByText('Pomalá: strany 12 až 30')).toHaveLength(1);
  });

  it('says growth is unknown when the tree before the session loaded only after ending', async () => {
    const device = await prepareDevice({ signedIn: true });
    const treeBefore = new HeldResponse();
    const grown = readingTree([COUNTED_SESSION, COUNTED_SESSION]);
    serveSession(device.api, readingSession(), grown);
    device.api.on('GET', TREE, treeBefore.respond, () => json(200, grown));
    device.api.on('POST', `${API_SESSION}/end`, () =>
      json(200, readingSession({ status: 'ended', activeSeconds: 1800 })),
    );
    await renderApp(SESSION_PATH);
    expect(await screen.findByText(BOOK.title)).toBeTruthy();

    await press('Ukončiť sedenie');
    await press('Áno, ukončiť');
    expect(await screen.findByText('Sedenie je za tebou')).toBeTruthy();
    await act(async () => {
      await treeBefore.release(json(200, grown));
    });

    expect(
      await screen.findByText(
        'Strom pred sedením sa nepodarilo načítať včas, preto nevieme ukázať, čo pribudlo.',
      ),
    ).toBeTruthy();
    expect(
      screen.queryByText(
        'Strom tentoraz nerástol. Rastie zo sedení, ktoré trvajú aspoň 5 minút a majú zapísanú stranu.',
      ),
    ).toBeNull();
  });
});
