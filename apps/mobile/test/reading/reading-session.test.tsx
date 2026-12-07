import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from 'expo-router/testing-library';
import { bodyOf, json, problem } from '../support/fake-api';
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

describe('reading session', () => {
  it('shows the book, the time measured by the server, the page and the tree', async () => {
    await openSession({ status: 'paused', activeSeconds: 754, checkpoints: [checkpoint(41)] });

    expect(screen.getByText('Pauza')).toBeTruthy();
    expect(screen.getByText('12:34')).toBeTruthy();
    expect(screen.getByText('Strana 41')).toBeTruthy();
    expect(screen.getByRole('image', { name: 'Strom: malý stromček' })).toBeTruthy();
    expect(screen.getByText('Strom porastie, keď sedenie ukončíš.')).toBeTruthy();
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
    expect(screen.getByText('31 až 58')).toBeTruthy();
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
});
