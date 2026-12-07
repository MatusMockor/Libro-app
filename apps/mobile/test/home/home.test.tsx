import { describe, expect, it } from '@jest/globals';
import { computeTree } from '@libro/tree-engine';
import { fireEvent, screen } from 'expo-router/testing-library';
import { json, networkFailure, noContent, problem } from '../support/fake-api';
import { press } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import { drawingOf } from '../support/tree-drawing';
import {
  clubEvent,
  growingTree,
  KRAKATIT,
  LIBRO,
  liveSession,
  mediaPhoto,
  ME,
  MY_USER_ID,
  ownSession,
  post,
  postActivity,
  queryOf,
  quietHome,
  readingActivity,
  readingIdOf,
  serveOwnSession,
  uuidFor,
} from './home-fixtures';

const EVENT_ID = uuidFor('event-1');
const SESSION_ID = uuidFor('session-1');
const SECOND_SESSION_ID = uuidFor('session-2');
const MY_SESSION_ID = uuidFor('my-session');
const POST_ID = uuidFor('post-1');

async function homeDevice() {
  const device = await prepareDevice({ signedIn: true });
  quietHome(device.api);

  return device;
}

function onePost(overrides: Parameters<typeof post>[1] = {}) {
  return () => json(200, { items: [postActivity(post(POST_ID, overrides))], nextCursor: null });
}

describe('home', () => {
  it('shows the next club event, who reads now, my growing tree and the activity', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/club-events', () =>
        json(200, { items: [clubEvent(EVENT_ID)], nextOffset: 1 }),
      )
      .on('GET', '/v1/reading-sessions/live', () =>
        json(200, { items: [liveSession(SESSION_ID, { participantCount: 2 })], nextOffset: null }),
      )
      .on('GET', '/v1/me/growing-trees', () =>
        json(200, { items: [growingTree()], nextOffset: null }),
      )
      .on('GET', `/v1/books/${KRAKATIT.id}`, () => json(200, { ...KRAKATIT, editions: [] }))
      .on('GET', '/v1/feed/activity', onePost());

    await renderApp();

    expect(await screen.findByText('Večer s Malým princom')).toBeTruthy();
    expect(screen.getByText('12. 5. 2030, 18:00')).toBeTruthy();
    expect(await screen.findByText('Jana Nováková')).toBeTruthy();
    expect(screen.getByText('kaviareň Mlyn · strana 42 · v skupine 2')).toBeTruthy();
    expect(await screen.findByText('Sadenica')).toBeTruthy();
    expect(await screen.findByText('Krakatit')).toBeTruthy();
    expect(screen.getByText('Započítané čítania: 3')).toBeTruthy();
    expect(await screen.findByText('Dnes som dočítal prvú kapitolu.')).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Večer s Malým princom, 12. 5. 2030, 18:00, Kníhkupectvo Pod hodinami, Kniha: Malý princ, Idú: 3 · Možno: 1',
      ),
    ).toBeTruthy();
    expect(queryOf(device.api.requestsTo('GET', '/v1/club-events')[0]).get('limit')).toBe('1');
    expect(queryOf(device.api.requestsTo('GET', '/v1/feed/activity')[0]).get('tab')).toBe(
      'following',
    );
  });

  it('shows calm empty states', async () => {
    await homeDevice();

    await renderApp();

    expect(await screen.findByText('Libro Club zatiaľ nechystá žiadne podujatie.')).toBeTruthy();
    expect(await screen.findByText('Z ľudí, ktorých sleduješ, teraz nikto nečíta.')).toBeTruthy();
    expect(await screen.findByText('Strom začne rásť s prvou rozčítanou knihou.')).toBeTruthy();
    expect(
      await screen.findByText('Zatiaľ tu nič nie je. Skús sledovať ďalších čitateľov.'),
    ).toBeTruthy();
  });

  it('shows a failed section and loads it again on retry', async () => {
    const device = await homeDevice();
    device.api.on('GET', '/v1/reading-sessions/live', networkFailure, () =>
      json(200, { items: [liveSession(SESSION_ID)], nextOffset: null }),
    );

    await renderApp();

    expect(
      await screen.findByText('Nepodarilo sa spojiť so serverom. Skontroluj pripojenie.'),
    ).toBeTruthy();
    await press('Skúsiť znova');

    expect(await screen.findByText('Jana Nováková')).toBeTruthy();
  });

  it('draws my growing tree from the engine output', async () => {
    const device = await homeDevice();
    const tree = computeTree({
      seed: 'growing-reading',
      finished: false,
      sessions: [
        { activeSeconds: 1800, checkpoints: [{ page: 10 }], markedParts: [] },
        { activeSeconds: 2400, checkpoints: [{ page: 30 }], markedParts: [] },
      ],
      decorations: [],
    });
    device.api
      .on('GET', '/v1/me/growing-trees', () =>
        json(200, { items: [{ ...growingTree(), tree }], nextOffset: null }),
      )
      .on('GET', `/v1/books/${KRAKATIT.id}`, () => json(200, { ...KRAKATIT, editions: [] }));

    await renderApp();

    const image = await screen.findByRole('image', { name: 'Strom: Sadenica, Krakatit' });
    expect(tree.branches.length).toBeGreaterThan(0);
    expect(tree.leaves.length).toBeGreaterThan(0);
    expect(drawingOf(image).limbs).toBe(tree.branches.length);
    expect(drawingOf(image).ellipses).toBeGreaterThan(tree.leaves.length);
    expect(screen.getByText('Započítané čítania: 2')).toBeTruthy();
  });

  it('asks for a newer app for a growing tree of an unknown engine version', async () => {
    const device = await homeDevice();
    const future = { ...growingTree(), tree: { ...growingTree().tree, treeEngineVersion: 2 } };
    device.api
      .on('GET', '/v1/me/growing-trees', () => json(200, { items: [future], nextOffset: null }))
      .on('GET', `/v1/books/${KRAKATIT.id}`, () => json(200, { ...KRAKATIT, editions: [] }));

    await renderApp();

    expect(await screen.findByText('Tento strom zobrazí novšia verzia aplikácie.')).toBeTruthy();
    expect(screen.getByText('Krakatit')).toBeTruthy();
    expect(screen.queryByRole('image', { name: 'Strom: Sadenica, Krakatit' })).toBeNull();
  });

  it('keeps a growing tree retryable when its book cannot be loaded', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/me/growing-trees', () =>
        json(200, { items: [growingTree()], nextOffset: null }),
      )
      .on('GET', `/v1/books/${KRAKATIT.id}`, networkFailure, () =>
        json(200, { ...KRAKATIT, editions: [] }),
      );

    await renderApp();

    expect(
      await screen.findByText('Nepodarilo sa spojiť so serverom. Skontroluj pripojenie.'),
    ).toBeTruthy();
    expect(screen.queryByText('Kniha mimo katalógu')).toBeNull();
    await press('Skúsiť znova');

    expect(await screen.findByText('Krakatit')).toBeTruthy();
  });

  it('shows a book outside the catalogue on the growing tree', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/me/growing-trees', () =>
        json(200, { items: [growingTree()], nextOffset: null }),
      )
      .on('GET', `/v1/books/${KRAKATIT.id}`, () => problem(404, 'book_not_found'));

    await renderApp();

    expect(await screen.findByText('Kniha mimo katalógu')).toBeTruthy();
  });

  it('offers a retry when my account or the reactions could not be loaded', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/me', networkFailure, () =>
        json(200, { id: MY_USER_ID, email: 'reader@example.com' }),
      )
      .on('GET', '/v1/feed/activity', onePost());

    await renderApp();

    expect(await screen.findByText('Niektoré časti domova sa nenačítali.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Nahlásiť' })).toBeNull();
    await press('Skúsiť znova');

    expect(await screen.findByRole('button', { name: 'Nahlásiť' })).toBeTruthy();
    expect(screen.queryByText('Niektoré časti domova sa nenačítali.')).toBeNull();
  });

  it('joins a reading session and opens the reading screen', async () => {
    const device = await homeDevice();
    const joined = ownSession(MY_SESSION_ID, { groupHostSessionId: SESSION_ID });
    serveOwnSession(device.api, joined)
      .on('GET', '/v1/reading-sessions/live', () =>
        json(200, { items: [liveSession(SESSION_ID)], nextOffset: null }),
      )
      .on('POST', `/v1/reading-sessions/${SESSION_ID}/join`, () => json(201, joined));

    await renderApp();
    await press('Pridať sa k čítaniu: Jana Nováková');

    expect(await screen.findByRole('button', { name: 'Ukončiť sedenie' })).toBeTruthy();
    expect(screen).toHavePathname(`/reading-session/${MY_SESSION_ID}`);
    expect(device.api.requestsTo('POST', `/v1/reading-sessions/${SESSION_ID}/join`)).toHaveLength(
      1,
    );
  });

  it('offers to return to my reading instead of joining while I read', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/reading-sessions/live', () =>
        json(200, { items: [liveSession(SESSION_ID)], nextOffset: null }),
      )
      .on('GET', '/v1/reading-sessions/current', () => json(200, ownSession(MY_SESSION_ID)));
    serveOwnSession(device.api, ownSession(MY_SESSION_ID));

    await renderApp();
    await press('Späť k čítaniu');

    expect(await screen.findByRole('button', { name: 'Ukončiť sedenie' })).toBeTruthy();
    expect(screen).toHavePathname(`/reading-session/${MY_SESSION_ID}`);
    expect(screen.queryByRole('button', { name: 'Pridať sa k čítaniu: Jana Nováková' })).toBeNull();
  });

  it('explains why joining failed', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/reading-sessions/live', () =>
        json(200, { items: [liveSession(SESSION_ID)], nextOffset: null }),
      )
      .on('POST', `/v1/reading-sessions/${SESSION_ID}/join`, () => problem(409, 'group_full'));

    await renderApp();
    await press('Pridať sa k čítaniu: Jana Nováková');

    expect(await screen.findByText('Skupina je plná.')).toBeTruthy();
    expect(screen).toHavePathname('/');
  });

  it('pages the live readers', async () => {
    const device = await homeDevice();
    device.api.on(
      'GET',
      '/v1/reading-sessions/live',
      () => json(200, { items: [liveSession(SESSION_ID)], nextOffset: 10 }),
      () =>
        json(200, {
          items: [liveSession(SESSION_ID), liveSession(SECOND_SESSION_ID, { host: ME })],
          nextOffset: null,
        }),
    );

    await renderApp();
    await press('Zobraziť ďalšie');

    expect(await screen.findByText('Ja')).toBeTruthy();
    expect(screen.getAllByText('Jana Nováková')).toHaveLength(1);
    expect(
      queryOf(device.api.requestsTo('GET', '/v1/reading-sessions/live')[1]).get('offset'),
    ).toBe('10');
  });

  it('does not call an empty live page with more readers empty', async () => {
    const device = await homeDevice();
    device.api.on(
      'GET',
      '/v1/reading-sessions/live',
      () => json(200, { items: [], nextOffset: 10 }),
      () => json(200, { items: [liveSession(SESSION_ID)], nextOffset: null }),
    );

    await renderApp();
    await press('Zobraziť ďalšie');

    expect(await screen.findByText('Jana Nováková')).toBeTruthy();
    expect(screen.queryByText('Z ľudí, ktorých sleduješ, teraz nikto nečíta.')).toBeNull();
  });
});

describe('activity', () => {
  it('filters by type and loads older activity with the cursor', async () => {
    const device = await homeDevice();
    device.api.on('GET', '/v1/feed/activity', (request) => {
      const query = queryOf(request);
      if (query.get('type') === 'announcements') {
        return json(200, {
          items: [
            postActivity(
              post(uuidFor('announcement'), { author: LIBRO, text: 'Stretnutie v piatok' }),
            ),
          ],
          nextCursor: null,
        });
      }

      if (query.get('cursor') === 'page-2') {
        return json(200, {
          items: [postActivity(post(uuidFor('older'), { text: 'Staršia myšlienka' }))],
          nextCursor: null,
        });
      }

      return json(200, { items: [postActivity(post(uuidFor('newer')))], nextCursor: 'page-2' });
    });

    await renderApp();
    await press('Zobraziť staršie');

    expect(await screen.findByText('Staršia myšlienka')).toBeTruthy();
    expect(screen.getByText('Dnes som dočítal prvú kapitolu.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Oznamy' }));

    expect(await screen.findByText('Stretnutie v piatok')).toBeTruthy();
    expect(screen.queryByText('Staršia myšlienka')).toBeNull();
    expect(screen.getByText('Libro')).toBeTruthy();
  });

  it('does not call a page of unknown activity with more to load empty', async () => {
    const device = await homeDevice();
    device.api.on(
      'GET',
      '/v1/feed/activity',
      () =>
        json(200, {
          items: [{ ...readingActivity('future', 'reading_started'), kind: 'book_wanted' }],
          nextCursor: 'page-2',
        }),
      onePost(),
    );

    await renderApp();

    expect(await screen.findByRole('button', { name: 'Zobraziť staršie' })).toBeTruthy();
    expect(screen.queryByText('Zatiaľ tu nič nie je. Skús sledovať ďalších čitateľov.')).toBeNull();
    await press('Zobraziť staršie');

    expect(await screen.findByText('Dnes som dočítal prvú kapitolu.')).toBeTruthy();
  });

  it('likes a post and reacts with an emoji', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/feed/activity', onePost())
      .on('PUT', `/v1/posts/${POST_ID}/like`, () => noContent())
      .on('PUT', `/v1/posts/${POST_ID}/reactions/books`, () => noContent());

    await renderApp();
    await press('Páči sa mi 2');

    expect(await screen.findByRole('button', { name: 'Páči sa mi 3' })).toBeTruthy();

    await press('Reagovať');
    await press('Reagovať 📚');

    expect(await screen.findByText('📚 1')).toBeTruthy();
    expect(device.api.requestsTo('PUT', `/v1/posts/${POST_ID}/like`)).toHaveLength(1);
    expect(device.api.requestsTo('PUT', `/v1/posts/${POST_ID}/reactions/books`)).toHaveLength(1);
  });

  it('keeps my like when a refresh answers with an older copy of the post', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/feed/activity', onePost())
      .on('PUT', `/v1/posts/${POST_ID}/like`, () => noContent());

    await renderApp();
    await press('Páči sa mi 2');
    expect(await screen.findByRole('button', { name: 'Páči sa mi 3' })).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Statusy' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Všetko' }));

    expect(await screen.findByRole('button', { name: 'Páči sa mi 3' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Páči sa mi 2' })).toBeNull();
  });

  it('withdraws a reaction and keeps the post when a like fails', async () => {
    const device = await homeDevice();
    device.api
      .on(
        'GET',
        '/v1/feed/activity',
        onePost({ reactions: [{ key: 'heart', emoji: '❤️', count: 1, reactedByMe: true }] }),
      )
      .on('DELETE', `/v1/posts/${POST_ID}/reactions/heart`, () => noContent())
      .on('PUT', `/v1/posts/${POST_ID}/like`, networkFailure);

    await renderApp();
    await press('❤️ 1');

    await screen.findByRole('button', { name: 'Páči sa mi 2' });
    expect(screen.queryByText('❤️ 1')).toBeNull();

    await press('Páči sa mi 2');

    expect(
      await screen.findByText('Nepodarilo sa spojiť so serverom. Skontroluj pripojenie.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Páči sa mi 2' })).toBeTruthy();
  });

  it('removes a post that is no longer available and loads the feed again', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/feed/activity', onePost(), () => json(200, { items: [], nextCursor: null }))
      .on('PUT', `/v1/posts/${POST_ID}/like`, () => problem(404, 'post_not_found'));

    await renderApp();
    await press('Páči sa mi 2');

    expect(
      await screen.findByText('Zatiaľ tu nič nie je. Skús sledovať ďalších čitateľov.'),
    ).toBeTruthy();
    expect(screen.queryByText('Dnes som dočítal prvú kapitolu.')).toBeNull();
    expect(device.api.requestsTo('GET', '/v1/feed/activity')).toHaveLength(2);
  });

  it('congratulates a friend on a finished book and remembers it across filters', async () => {
    const device = await homeDevice();
    const readingId = readingIdOf('finished-1');
    device.api
      .on('GET', '/v1/feed/activity', () =>
        json(200, {
          items: [
            readingActivity('finished-1', 'book_finished', {
              reading: {
                readingId,
                book: KRAKATIT,
                review: { rating: 4, text: 'Silné čítanie.', photo: null },
              },
            }),
          ],
          nextCursor: null,
        }),
      )
      .on('PUT', `/v1/readings/${readingId}/congratulation`, () => noContent());

    await renderApp();

    expect(await screen.findByLabelText('Hodnotenie 4 z 5')).toBeTruthy();
    expect(screen.getByText('Silné čítanie.')).toBeTruthy();

    await press('Zablahoželať');

    expect(await screen.findByText('Gratulácia odoslaná')).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Čítanie' }));

    expect(await screen.findByText('Gratulácia odoslaná')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zablahoželať' })).toBeNull();
    expect(device.api.requestsTo('PUT', `/v1/readings/${readingId}/congratulation`)).toHaveLength(
      1,
    );
  });

  it('shows the photo of a review', async () => {
    const device = await homeDevice();
    device.api.on('GET', '/v1/feed/activity', () =>
      json(200, {
        items: [
          readingActivity('finished-1', 'book_finished', {
            reading: {
              readingId: readingIdOf('finished-1'),
              book: KRAKATIT,
              review: { rating: 5, text: null, photo: mediaPhoto('review-photo') },
            },
          }),
        ],
        nextCursor: null,
      }),
    );

    await renderApp();

    expect(await screen.findByLabelText('Fotka k recenzii')).toBeTruthy();
  });

  it('loads fresh photo links when a photo fails to load', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/feed/activity', onePost({ photos: [mediaPhoto('expired')] }))
      .on('GET', `/v1/posts/${POST_ID}`, () =>
        json(200, post(POST_ID, { photos: [mediaPhoto('fresh')] })),
      );

    await renderApp();
    await fireEvent(await screen.findByLabelText('Fotka príspevku'), 'error');

    expect(await screen.findByText('Fotku sa nepodarilo načítať.')).toBeTruthy();
    await press('Načítať fotku znova');

    expect(await screen.findByLabelText('Fotka príspevku')).toHaveProp('source', {
      uri: mediaPhoto('fresh').variants.medium.url,
    });
    expect(screen.queryByText('Fotku sa nepodarilo načítať.')).toBeNull();
  });

  it('offers no insight on a started reading that is already finished', async () => {
    const device = await homeDevice();
    device.api.on('GET', '/v1/feed/activity', () =>
      json(200, {
        items: [
          readingActivity('finished', 'book_finished', {
            reading: { readingId: readingIdOf('started'), book: KRAKATIT, review: null },
          }),
          readingActivity('started', 'reading_started'),
        ],
        nextCursor: null,
      }),
    );

    await renderApp();

    expect(await screen.findByText('Začína čítať')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pridať myšlienku' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Zablahoželať' })).toBeTruthy();
  });

  it('offers no encouragement or report on my own activity and ignores unknown kinds', async () => {
    const device = await homeDevice();
    device.api.on('GET', '/v1/feed/activity', () =>
      json(200, {
        items: [
          readingActivity('mine', 'reading_started', { actorId: MY_USER_ID, actor: ME }),
          postActivity(
            post(uuidFor('my-post'), { authorId: MY_USER_ID, author: ME, text: 'Môj status' }),
          ),
          { ...readingActivity('future', 'reading_started'), kind: 'book_wanted' },
          readingActivity('theirs', 'reading_started'),
        ],
        nextCursor: null,
      }),
    );

    await renderApp();

    expect(await screen.findByText('Môj status')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Nahlásiť' })).toBeNull();
    expect(screen.getAllByText('Začína čítať')).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Pridať myšlienku' })).toHaveLength(1);
  });
});
