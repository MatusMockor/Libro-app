import { describe, expect, it } from '@jest/globals';
import { act, fireEvent, screen } from 'expo-router/testing-library';
import { returnToForeground } from '../support/app-state';
import { json, networkFailure, problem } from '../support/fake-api';
import { heldResponse } from '../support/held-response';
import { press, settleApp } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import {
  clubEvent,
  liveSession,
  ownSession,
  post,
  postActivity,
  queryOf,
  quietHome,
  uuidFor,
} from './home-fixtures';

const SESSION_ID = uuidFor('session-1');
const MY_SESSION_ID = uuidFor('my-session');
const EVENT_ID = uuidFor('event-1');
const POST_ID = uuidFor('post-1');

async function homeDevice() {
  const device = await prepareDevice({ signedIn: true });
  quietHome(device.api);

  return device;
}

function activityPage(name: string, text: string, nextCursor: string | null) {
  return json(200, { items: [postActivity(post(uuidFor(name), { text }))], nextCursor });
}

async function pullToRefresh() {
  const control = refreshControlAbove(screen.getByRole('header', { name: 'Domov' }));
  expect(control).toBeDefined();
  if (control !== undefined) {
    await fireEvent(control, 'refresh');
  }
  await settleApp();
}

type HostNode = ReturnType<typeof screen.getByText>;

function refreshControlAbove(node: HostNode | null): HostNode | undefined {
  if (node === null) {
    return undefined;
  }

  const control = node.children.find(
    (child): child is HostNode => typeof child !== 'string' && child.type === 'RCTRefreshControl',
  );

  return control ?? refreshControlAbove(node.parent);
}

function cursorsOf(requests: readonly Request[]): (string | null)[] {
  return requests.map((request) => queryOf(request).get('cursor'));
}

describe('home refresh', () => {
  it('reloads every loaded page of the feed when the app returns to the foreground', async () => {
    const device = await homeDevice();
    device.api.on('GET', '/v1/feed/activity', (request) =>
      queryOf(request).get('cursor') === 'page-2'
        ? activityPage('older', 'Staršia myšlienka', null)
        : activityPage('newer', 'Novšia myšlienka', 'page-2'),
    );

    await renderApp();
    await press('Zobraziť staršie');
    expect(await screen.findByText('Staršia myšlienka')).toBeTruthy();

    await returnToForeground();
    await settleApp();

    expect(cursorsOf(device.api.requestsTo('GET', '/v1/feed/activity'))).toEqual([
      null,
      'page-2',
      null,
      'page-2',
    ]);
    expect(screen.getByText('Novšia myšlienka')).toBeTruthy();
    expect(screen.getByText('Staršia myšlienka')).toBeTruthy();
  });

  it('reloads every loaded page of the feed when I come back to home', async () => {
    const device = await homeDevice();
    device.api.on('GET', '/v1/feed/activity', (request) =>
      queryOf(request).get('cursor') === 'page-2'
        ? activityPage('older', 'Staršia myšlienka', null)
        : activityPage('newer', 'Novšia myšlienka', 'page-2'),
    );

    await renderApp();
    await press('Zobraziť staršie');
    expect(await screen.findByText('Staršia myšlienka')).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Čítať' }));
    expect(await screen.findByText('Začať čítanie')).toBeTruthy();
    await fireEvent.press(screen.getByText('Domov'));
    await settleApp();

    expect(cursorsOf(device.api.requestsTo('GET', '/v1/feed/activity'))).toEqual([
      null,
      'page-2',
      null,
      'page-2',
    ]);
    expect(await screen.findByText('Staršia myšlienka')).toBeTruthy();
  });

  it('stops reloading the pages of a filter I left', async () => {
    const device = await homeDevice();
    const heldFirstPage = heldResponse();
    let firstPages = 0;
    device.api.on('GET', '/v1/feed/activity', (request) => {
      const query = queryOf(request);
      if (query.get('type') === 'posts') {
        return activityPage('status', 'Iba statusy', null);
      }

      if (query.get('cursor') === 'page-2') {
        return activityPage('second', 'Druhá strana', 'page-3');
      }

      if (query.get('cursor') === 'page-3') {
        return activityPage('third', 'Tretia strana', null);
      }

      firstPages += 1;

      return firstPages === 2
        ? heldFirstPage.responder(request)
        : activityPage('first', 'Prvá strana', 'page-2');
    });

    await renderApp();
    await press('Zobraziť staršie');
    await screen.findByText('Druhá strana');
    await press('Zobraziť staršie');
    await screen.findByText('Tretia strana');

    await returnToForeground();
    await fireEvent.press(screen.getByRole('tab', { name: 'Statusy' }));
    expect(await screen.findByText('Iba statusy')).toBeTruthy();
    await act(() => {
      heldFirstPage.release(activityPage('first', 'Prvá strana', 'page-2'));
    });
    await settleApp();

    const allTypes = device.api
      .requestsTo('GET', '/v1/feed/activity')
      .filter((request) => queryOf(request).get('type') === 'all');
    expect(cursorsOf(allTypes)).toEqual([null, 'page-2', 'page-3', null]);
    expect(screen.getByText('Iba statusy')).toBeTruthy();
  });

  it('retries the failed older page when the first page was empty', async () => {
    const device = await homeDevice();
    device.api.on(
      'GET',
      '/v1/feed/activity',
      () => json(200, { items: [], nextCursor: 'page-2' }),
      networkFailure,
      () => activityPage('older', 'Staršia myšlienka', null),
    );

    await renderApp();
    await press('Zobraziť staršie');
    expect(
      await screen.findByText('Nepodarilo sa spojiť so serverom. Skontroluj pripojenie.'),
    ).toBeTruthy();
    expect(screen.queryByText('Zobraziť staršie')).toBeNull();
    await press('Skúsiť znova');

    expect(await screen.findByText('Staršia myšlienka')).toBeTruthy();
    expect(cursorsOf(device.api.requestsTo('GET', '/v1/feed/activity'))).toEqual([
      null,
      'page-2',
      'page-2',
    ]);
  });

  it('retries the failed page of live readers when the first page was empty', async () => {
    const device = await homeDevice();
    device.api.on(
      'GET',
      '/v1/reading-sessions/live',
      () => json(200, { items: [], nextOffset: 10 }),
      networkFailure,
      () => json(200, { items: [liveSession(SESSION_ID)], nextOffset: null }),
    );

    await renderApp();
    await press('Zobraziť ďalšie');
    expect(
      await screen.findByText('Nepodarilo sa spojiť so serverom. Skontroluj pripojenie.'),
    ).toBeTruthy();
    expect(screen.queryByText('Zobraziť ďalšie')).toBeNull();
    await press('Skúsiť znova');

    expect(await screen.findByText('Jana Nováková')).toBeTruthy();
    expect(
      device.api
        .requestsTo('GET', '/v1/reading-sessions/live')
        .map((request) => queryOf(request).get('offset')),
    ).toEqual(['0', '10', '10']);
  });

  it('reloads the current filter when a post I responded to is gone', async () => {
    const device = await homeDevice();
    const heldLike = heldResponse();
    device.api
      .on('GET', '/v1/feed/activity', (request) =>
        queryOf(request).get('type') === 'posts'
          ? activityPage('status', 'Iba statusy', null)
          : json(200, { items: [postActivity(post(POST_ID))], nextCursor: null }),
      )
      .on('PUT', `/v1/posts/${POST_ID}/like`, heldLike.responder);

    await renderApp();
    await press('Páči sa mi 2');
    await fireEvent.press(screen.getByRole('tab', { name: 'Statusy' }));
    expect(await screen.findByText('Iba statusy')).toBeTruthy();

    await act(() => {
      heldLike.release(problem(404, 'post_not_found'));
    });
    await settleApp();

    expect(screen.getByText('Iba statusy')).toBeTruthy();
    const types = device.api
      .requestsTo('GET', '/v1/feed/activity')
      .map((request) => queryOf(request).get('type'));
    expect(types).toEqual(['all', 'posts', 'posts']);
  });
});

describe('own reading on home', () => {
  it('offers neither joining nor returning while it is not known whether I read', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/reading-sessions/live', () =>
        json(200, { items: [liveSession(SESSION_ID)], nextOffset: null }),
      )
      .on(
        'GET',
        '/v1/reading-sessions/current',
        () => json(200, ownSession(MY_SESSION_ID)),
        networkFailure,
        () => problem(404, 'reading_session_not_found'),
      );

    await renderApp();
    expect(await screen.findByRole('button', { name: 'Späť k čítaniu' })).toBeTruthy();

    await returnToForeground();

    expect(
      await screen.findByText(
        'Nepodarilo sa zistiť, či práve čítaš. Pridať sa ani vrátiť k čítaniu sa teraz nedá.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Späť k čítaniu' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pridať sa k čítaniu: Jana Nováková' })).toBeNull();

    await press('Skúsiť znova');

    expect(
      await screen.findByRole('button', { name: 'Pridať sa k čítaniu: Jana Nováková' }),
    ).toBeTruthy();
  });

  it('does not offer returning to a group I joined while it is not known whether I read', async () => {
    const device = await homeDevice();
    device.api
      .on('GET', '/v1/reading-sessions/live', () =>
        json(200, { items: [liveSession(SESSION_ID, { joinedByMe: true })], nextOffset: null }),
      )
      .on(
        'GET',
        '/v1/reading-sessions/current',
        () => json(200, ownSession(MY_SESSION_ID)),
        networkFailure,
      );

    await renderApp();
    expect(await screen.findByRole('button', { name: 'Späť k čítaniu' })).toBeTruthy();

    await returnToForeground();

    expect(
      await screen.findByText(
        'Nepodarilo sa zistiť, či práve čítaš. Pridať sa ani vrátiť k čítaniu sa teraz nedá.',
      ),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Späť k čítaniu' })).toBeNull();
  });
});

describe('home sections on a failed refresh', () => {
  it('keeps the next event and offers a retry when pulling to refresh fails', async () => {
    const device = await homeDevice();
    device.api.on(
      'GET',
      '/v1/club-events',
      () => json(200, { items: [clubEvent(EVENT_ID)], nextOffset: null }),
      networkFailure,
      () => json(200, { items: [], nextOffset: null }),
    );

    await renderApp();
    expect(await screen.findByText('Večer s Malým princom')).toBeTruthy();

    await pullToRefresh();

    expect(
      await screen.findByText('Nepodarilo sa obnoviť údaje, zobrazené môžu byť staršie.'),
    ).toBeTruthy();
    expect(screen.getByText('Večer s Malým princom')).toBeTruthy();

    await press('Skúsiť znova');

    expect(await screen.findByText('Libro Club zatiaľ nechystá žiadne podujatie.')).toBeTruthy();
    expect(
      screen.queryByText('Nepodarilo sa obnoviť údaje, zobrazené môžu byť staršie.'),
    ).toBeNull();
  });
});

describe('home details on refresh', () => {
  it('shows that an event no longer exists when a refresh cannot find it', async () => {
    const device = await homeDevice();
    device.api.on(
      'GET',
      `/v1/club-events/${EVENT_ID}`,
      () => json(200, clubEvent(EVENT_ID)),
      () => problem(404, 'club_event_not_found'),
    );

    await renderApp(`/club-events/${EVENT_ID}`);
    expect(await screen.findByText('12. 5. 2030, 18:00')).toBeTruthy();

    await returnToForeground();

    expect(await screen.findByText('Toto podujatie už neexistuje.')).toBeTruthy();
    expect(screen.queryByText('12. 5. 2030, 18:00')).toBeNull();
  });

  it('shows that a reading group is gone when a refresh cannot find it', async () => {
    const device = await homeDevice();
    device.api.on(
      'GET',
      `/v1/reading-sessions/${SESSION_ID}/group`,
      () =>
        json(200, {
          book: null,
          host: null,
          participants: [],
        }),
      () => problem(404, 'reading_session_not_found'),
    );

    await renderApp(`/reading-groups/${SESSION_ID}`);
    expect(await screen.findByText('Kniha mimo katalógu')).toBeTruthy();

    await returnToForeground();

    expect(await screen.findByText('Toto čítanie už nie je dostupné.')).toBeTruthy();
    expect(screen.queryByText('Kniha mimo katalógu')).toBeNull();
  });
});
