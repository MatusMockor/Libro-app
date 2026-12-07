import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from 'expo-router/testing-library';
import { bodyOf, json, noContent, problem } from '../support/fake-api';
import { press } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import { clubEvent, JANA, PETER, queryOf, quietHome, uuidFor } from './home-fixtures';

const EVENT_ID = uuidFor('event-1');
const OLD_EVENT_ID = uuidFor('event-old');

async function eventDevice() {
  const device = await prepareDevice({ signedIn: true });
  quietHome(device.api);

  return device;
}

describe('club events', () => {
  it('opens the announced event from home with its details', async () => {
    const device = await eventDevice();
    const event = clubEvent(EVENT_ID, {
      endsAt: new Date(2030, 4, 12, 20, 30).toISOString(),
      capacity: 12,
    });
    device.api
      .on('GET', '/v1/club-events', () => json(200, { items: [event], nextOffset: null }))
      .on('GET', `/v1/club-events/${EVENT_ID}`, () => json(200, event));

    await renderApp();
    await press(
      'Večer s Malým princom, 12. 5. 2030, 18:00, Kníhkupectvo Pod hodinami, Kniha: Malý princ, Idú: 3 · Možno: 1',
    );

    expect(await screen.findByText('12. 5. 2030, 18:00 - 20:30')).toBeTruthy();
    expect(screen.getByText('Kníhkupectvo Pod hodinami\nHlavná 1, Košice')).toBeTruthy();
    expect(screen.getByText('Malý princ · Antoine de Saint-Exupéry')).toBeTruthy();
    expect(
      screen.getByText('Idú: 3 · Možno: 1\nKapacita: 12\nJana Nováková, Peter Malý'),
    ).toBeTruthy();
    expect(screen).toHavePathname(`/club-events/${EVENT_ID}`);
  });

  it('answers going and shows the new answer', async () => {
    const device = await eventDevice();
    device.api
      .on(
        'GET',
        `/v1/club-events/${EVENT_ID}`,
        () => json(200, clubEvent(EVENT_ID)),
        () => json(200, clubEvent(EVENT_ID, { myAttendance: 'going', goingCount: 4 })),
      )
      .on('PUT', `/v1/club-events/${EVENT_ID}/attendance`, () => noContent());

    await renderApp(`/club-events/${EVENT_ID}`);
    await press('Idem');

    expect(await screen.findByText(/Idú: 4/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Idem' })).toBeSelected();
    expect(
      await bodyOf(device.api.requestsTo('PUT', `/v1/club-events/${EVENT_ID}/attendance`)[0]),
    ).toEqual({ status: 'going' });
  });

  it('withdraws the answer when it is pressed again', async () => {
    const device = await eventDevice();
    device.api
      .on(
        'GET',
        `/v1/club-events/${EVENT_ID}`,
        () => json(200, clubEvent(EVENT_ID, { myAttendance: 'maybe' })),
        () => json(200, clubEvent(EVENT_ID)),
      )
      .on('DELETE', `/v1/club-events/${EVENT_ID}/attendance`, () => noContent());

    await renderApp(`/club-events/${EVENT_ID}`);
    await press('Možno');

    expect(await screen.findByText(/Idú: 3/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Možno' })).not.toBeSelected();
    expect(device.api.requestsTo('DELETE', `/v1/club-events/${EVENT_ID}/attendance`)).toHaveLength(
      1,
    );
  });

  it('explains a full event', async () => {
    const device = await eventDevice();
    device.api
      .on('GET', `/v1/club-events/${EVENT_ID}`, () => json(200, clubEvent(EVENT_ID)))
      .on('PUT', `/v1/club-events/${EVENT_ID}/attendance`, () => problem(409, 'club_event_full'));

    await renderApp(`/club-events/${EVENT_ID}`);
    await press('Idem');

    expect(await screen.findByText('Podujatie je plné.')).toBeTruthy();
  });

  it('shows a cancelled event without answers', async () => {
    const device = await eventDevice();
    device.api.on('GET', `/v1/club-events/${EVENT_ID}`, () =>
      json(200, clubEvent(EVENT_ID, { cancelledAt: '2026-12-01T10:00:00.000Z' })),
    );

    await renderApp(`/club-events/${EVENT_ID}`);

    expect(await screen.findByText('Toto podujatie je zrušené.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Idem' })).toBeNull();
  });

  it('lets me withdraw my answer to an event that has ended', async () => {
    const device = await eventDevice();
    const ended = {
      startsAt: new Date(2025, 9, 1, 18, 0).toISOString(),
      myAttendance: 'going' as const,
    };
    device.api
      .on(
        'GET',
        `/v1/club-events/${EVENT_ID}`,
        () => json(200, clubEvent(EVENT_ID, ended)),
        () => json(200, clubEvent(EVENT_ID, { ...ended, myAttendance: null })),
      )
      .on('DELETE', `/v1/club-events/${EVENT_ID}/attendance`, () => noContent());

    await renderApp(`/club-events/${EVENT_ID}`);

    expect(await screen.findByText('Toto podujatie sa už skončilo.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Idem' })).toBeNull();
    await press('Zrušiť moju odpoveď');

    expect(await screen.findByText('Toto podujatie sa už skončilo.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Zrušiť moju odpoveď' })).toBeNull();
    expect(device.api.requestsTo('DELETE', `/v1/club-events/${EVENT_ID}/attendance`)).toHaveLength(
      1,
    );
  });

  it('loads the event again when it was cancelled meanwhile', async () => {
    const device = await eventDevice();
    device.api
      .on(
        'GET',
        `/v1/club-events/${EVENT_ID}`,
        () => json(200, clubEvent(EVENT_ID)),
        () => json(200, clubEvent(EVENT_ID, { cancelledAt: '2026-12-07T10:00:00.000Z' })),
      )
      .on('PUT', `/v1/club-events/${EVENT_ID}/attendance`, () =>
        problem(409, 'club_event_cancelled'),
      );

    await renderApp(`/club-events/${EVENT_ID}`);
    await press('Idem');

    expect(await screen.findByText('Toto podujatie je zrušené.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Idem' })).toBeNull();
  });

  it('shows my new answer in the list after coming back from the event', async () => {
    const device = await eventDevice();
    device.api
      .on(
        'GET',
        '/v1/club-events',
        () => json(200, { items: [clubEvent(EVENT_ID)], nextOffset: null }),
        () =>
          json(200, {
            items: [clubEvent(EVENT_ID, { myAttendance: 'going', goingCount: 4 })],
            nextOffset: null,
          }),
      )
      .on(
        'GET',
        `/v1/club-events/${EVENT_ID}`,
        () => json(200, clubEvent(EVENT_ID)),
        () => json(200, clubEvent(EVENT_ID, { myAttendance: 'going', goingCount: 4 })),
      )
      .on('PUT', `/v1/club-events/${EVENT_ID}/attendance`, () => noContent());

    await renderApp('/club-events');
    await press(
      'Večer s Malým princom, 12. 5. 2030, 18:00, Kníhkupectvo Pod hodinami, Kniha: Malý princ, Idú: 3 · Možno: 1',
    );
    await press('Idem');
    expect(await screen.findByText(/Idú: 4/)).toBeTruthy();
    await press('Späť');

    expect(await screen.findByText('Ideš')).toBeTruthy();
    expect(screen).toHavePathname('/club-events');
  });

  it('shows an unknown event', async () => {
    const device = await eventDevice();
    device.api.on('GET', `/v1/club-events/${EVENT_ID}`, () => problem(404, 'club_event_not_found'));

    await renderApp(`/club-events/${EVENT_ID}`);

    expect(await screen.findByText('Toto podujatie už neexistuje.')).toBeTruthy();
  });

  it('lists upcoming and past events', async () => {
    const device = await eventDevice();
    device.api.on('GET', '/v1/club-events', (request) =>
      queryOf(request).get('when') === 'past'
        ? json(200, {
            items: [
              clubEvent(OLD_EVENT_ID, {
                title: 'Jesenné čítanie',
                startsAt: new Date(2025, 9, 1, 18, 0).toISOString(),
              }),
            ],
            nextOffset: null,
          })
        : json(200, { items: [clubEvent(EVENT_ID)], nextOffset: null }),
    );

    await renderApp('/club-events');

    expect(await screen.findByText('Večer s Malým princom')).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Minulé' }));

    expect(await screen.findByText('Jesenné čítanie')).toBeTruthy();
    expect(screen.queryByText('Večer s Malým princom')).toBeNull();
  });

  it('lists who goes and who maybe goes', async () => {
    const device = await eventDevice();
    device.api.on('GET', `/v1/club-events/${EVENT_ID}/attendees`, (request) =>
      json(200, {
        items: [
          queryOf(request).get('status') === 'maybe'
            ? {
                userId: PETER.userId,
                user: PETER,
                status: 'maybe',
                respondedAt: '2026-12-01T10:00:00.000Z',
              }
            : {
                userId: JANA.userId,
                user: JANA,
                status: 'going',
                respondedAt: '2026-12-01T10:00:00.000Z',
              },
        ],
        nextOffset: null,
      }),
    );

    await renderApp(`/club-events/${EVENT_ID}/attendees`);

    expect(await screen.findByText('Jana Nováková')).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Možno' }));

    expect(await screen.findByText('Peter Malý')).toBeTruthy();
    expect(screen.queryByText('Jana Nováková')).toBeNull();
  });
});
