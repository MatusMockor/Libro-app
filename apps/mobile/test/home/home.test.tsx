import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from 'expo-router/testing-library';
import { json, networkFailure, noContent, problem } from '../support/fake-api';
import { press } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import {
  clubEvent,
  growingTree,
  KRAKATIT,
  LIBRO,
  liveSession,
  ME,
  MY_USER_ID,
  post,
  postActivity,
  queryOf,
  quietHome,
  readingActivity,
} from './home-fixtures';

async function homeDevice() {
  const device = await prepareDevice({ signedIn: true });
  quietHome(device.api);

  return device;
}

describe('home', () => {
  it('shows the next club event, who reads now, my growing tree and the activity', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/club-events', () =>
        json(200, { items: [clubEvent('event-1')], nextOffset: 1 }),
      )
      .on('GET', '/v1/reading-sessions/live', () =>
        json(200, { items: [liveSession('session-1', { participantCount: 2 })], nextOffset: null }),
      )
      .on('GET', '/v1/me/growing-trees', () =>
        json(200, { items: [growingTree()], nextOffset: null }),
      )
      .on('GET', `/v1/books/${KRAKATIT.id}`, () => json(200, { ...KRAKATIT, editions: [] }))
      .on('GET', '/v1/feed/activity', () =>
        json(200, { items: [postActivity(post('post-1'))], nextCursor: null }),
      );

    await renderApp();

    expect(await screen.findByText('Večer s Malým princom')).toBeTruthy();
    expect(screen.getByText('12. 5. 2030, 18:00')).toBeTruthy();
    expect(await screen.findByText('Jana Nováková')).toBeTruthy();
    expect(screen.getByText('kaviareň Mlyn · strana 42 · v skupine 2')).toBeTruthy();
    expect(await screen.findByText('Sadenica')).toBeTruthy();
    expect(await screen.findByText('Krakatit')).toBeTruthy();
    expect(screen.getByText('Započítané čítania: 3')).toBeTruthy();
    expect(await screen.findByText('Dnes som dočítal prvú kapitolu.')).toBeTruthy();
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
      json(200, { items: [liveSession('session-1')], nextOffset: null }),
    );

    await renderApp();

    expect(
      await screen.findByText('Nepodarilo sa spojiť so serverom. Skontroluj pripojenie.'),
    ).toBeTruthy();
    await press('Skúsiť znova');

    expect(await screen.findByText('Jana Nováková')).toBeTruthy();
  });

  it('joins a reading session and opens the reading screen', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/reading-sessions/live', () =>
        json(200, { items: [liveSession('session-1')], nextOffset: null }),
      )
      .on('POST', '/v1/reading-sessions/session-1/join', () => json(201, {}));

    await renderApp();
    await press('Pridať sa k čítaniu: Jana Nováková');

    expect(await screen.findByText('Čítanie')).toBeTruthy();
    expect(screen).toHavePathname('/reading-session');
    expect(device.api.requestsTo('POST', '/v1/reading-sessions/session-1/join')).toHaveLength(1);
  });

  it('explains why joining failed', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/reading-sessions/live', () =>
        json(200, { items: [liveSession('session-1')], nextOffset: null }),
      )
      .on('POST', '/v1/reading-sessions/session-1/join', () =>
        problem(409, 'reading_session_already_open'),
      );

    await renderApp();
    await press('Pridať sa k čítaniu: Jana Nováková');

    expect(await screen.findByText('Už máš otvorené čítanie. Najprv ho ukonči.')).toBeTruthy();
    expect(screen).toHavePathname('/');
  });

  it('pages the live readers', async () => {
    const device = await homeDevice();
    device.api.on(
      'GET',
      '/v1/reading-sessions/live',
      () => json(200, { items: [liveSession('session-1')], nextOffset: 10 }),
      () =>
        json(200, {
          items: [liveSession('session-1'), liveSession('session-2', { host: ME })],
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
});

describe('activity', () => {
  it('filters by type and loads older activity with the cursor', async () => {
    const device = await homeDevice();
    device.api.on('GET', '/v1/feed/activity', (request) => {
      const query = queryOf(request);
      if (query.get('type') === 'announcements') {
        return json(200, {
          items: [
            postActivity(post('announcement', { author: LIBRO, text: 'Stretnutie v piatok' })),
          ],
          nextCursor: null,
        });
      }

      if (query.get('cursor') === 'page-2') {
        return json(200, {
          items: [postActivity(post('older', { text: 'Staršia myšlienka' }))],
          nextCursor: null,
        });
      }

      return json(200, { items: [postActivity(post('newer'))], nextCursor: 'page-2' });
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

  it('likes a post and reacts with an emoji', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/feed/activity', () =>
        json(200, { items: [postActivity(post('post-1'))], nextCursor: null }),
      )
      .on('PUT', '/v1/posts/post-1/like', () => noContent())
      .on('PUT', '/v1/posts/post-1/reactions/books', () => noContent());

    await renderApp();
    await press('Páči sa mi');

    expect(await screen.findByText('Páči sa mi 3')).toBeTruthy();

    await press('Reagovať');
    await press('Reagovať 📚');

    expect(await screen.findByText('📚 1')).toBeTruthy();
    expect(device.api.requestsTo('PUT', '/v1/posts/post-1/like')).toHaveLength(1);
    expect(device.api.requestsTo('PUT', '/v1/posts/post-1/reactions/books')).toHaveLength(1);
  });

  it('withdraws a reaction and keeps the post when a like fails', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/feed/activity', () =>
        json(200, {
          items: [
            postActivity(
              post('post-1', {
                reactions: [{ key: 'heart', emoji: '❤️', count: 1, reactedByMe: true }],
              }),
            ),
          ],
          nextCursor: null,
        }),
      )
      .on('DELETE', '/v1/posts/post-1/reactions/heart', () => noContent())
      .on('PUT', '/v1/posts/post-1/like', () => problem(404, 'post_not_found'));

    await renderApp();
    await press('❤️ 1');

    await screen.findByText('Páči sa mi 2');
    expect(screen.queryByText('❤️ 1')).toBeNull();

    await press('Páči sa mi');

    expect(await screen.findByText('Tento príspevok už nie je dostupný.')).toBeTruthy();
    expect(screen.getByText('Páči sa mi 2')).toBeTruthy();
  });

  it('congratulates a friend on a finished book', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/feed/activity', () =>
        json(200, {
          items: [
            readingActivity('finished-1', 'book_finished', {
              reading: {
                readingId: 'reading-finished-1',
                book: KRAKATIT,
                review: { rating: 4, text: 'Silné čítanie.', photo: null },
              },
            }),
          ],
          nextCursor: null,
        }),
      )
      .on('PUT', '/v1/readings/reading-finished-1/congratulation', () => noContent());

    await renderApp();

    expect(await screen.findByLabelText('Hodnotenie 4 z 5')).toBeTruthy();
    expect(screen.getByText('Silné čítanie.')).toBeTruthy();

    await press('Zablahoželať');

    expect(await screen.findByText('Gratulácia odoslaná')).toBeTruthy();
    expect(
      device.api.requestsTo('PUT', '/v1/readings/reading-finished-1/congratulation'),
    ).toHaveLength(1);
  });

  it('offers no encouragement or report on my own activity and ignores unknown kinds', async () => {
    const device = await homeDevice();
    device.api.on('GET', '/v1/feed/activity', () =>
      json(200, {
        items: [
          readingActivity('mine', 'reading_started', { actorId: MY_USER_ID, actor: ME }),
          postActivity(post('my-post', { authorId: MY_USER_ID, author: ME, text: 'Môj status' })),
          { ...readingActivity('future', 'reading_started'), kind: 'book_wanted' },
          readingActivity('theirs', 'reading_started', {
            reading: { readingId: 'reading-theirs', book: KRAKATIT, review: null },
          }),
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
