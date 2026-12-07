import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from 'expo-router/testing-library';
import { bodyOf, json, noContent, problem } from '../support/fake-api';
import { press } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import { clubEvent, JANA, PETER, queryOf, quietHome } from './home-fixtures';

async function eventDevice() {
  const device = await prepareDevice({ signedIn: true });
  quietHome(device.api);

  return device;
}

describe('club events', () => {
  it('opens the announced event from home with its details', async () => {
    const device = await eventDevice();
    const event = clubEvent('event-1', {
      endsAt: new Date(2030, 4, 12, 20, 30).toISOString(),
      capacity: 12,
    });
    device.api
      .on('GET', '/v1/club-events', () => json(200, { items: [event], nextOffset: null }))
      .on('GET', '/v1/club-events/event-1', () => json(200, event));

    await renderApp();
    await press('Večer s Malým princom');

    expect(await screen.findByText('12. 5. 2030, 18:00 - 20:30')).toBeTruthy();
    expect(screen.getByText('Kníhkupectvo Pod hodinami\nHlavná 1, Košice')).toBeTruthy();
    expect(screen.getByText('Malý princ · Antoine de Saint-Exupéry')).toBeTruthy();
    expect(
      screen.getByText('Idú: 3 · Možno: 1\nKapacita: 12\nJana Nováková, Peter Malý'),
    ).toBeTruthy();
    expect(screen).toHavePathname('/club-events/event-1');
  });

  it('answers going and shows the new answer', async () => {
    const device = await eventDevice();
    device.api
      .on(
        'GET',
        '/v1/club-events/event-1',
        () => json(200, clubEvent('event-1')),
        () => json(200, clubEvent('event-1', { myAttendance: 'going', goingCount: 4 })),
      )
      .on('PUT', '/v1/club-events/event-1/attendance', () => noContent());

    await renderApp('/club-events/event-1');
    await press('Idem');

    expect(await screen.findByText(/Idú: 4/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Idem' })).toBeSelected();
    expect(
      await bodyOf(device.api.requestsTo('PUT', '/v1/club-events/event-1/attendance')[0]),
    ).toEqual({ status: 'going' });
  });

  it('withdraws the answer when it is pressed again', async () => {
    const device = await eventDevice();
    device.api
      .on(
        'GET',
        '/v1/club-events/event-1',
        () => json(200, clubEvent('event-1', { myAttendance: 'maybe' })),
        () => json(200, clubEvent('event-1')),
      )
      .on('DELETE', '/v1/club-events/event-1/attendance', () => noContent());

    await renderApp('/club-events/event-1');
    await press('Možno');

    expect(await screen.findByText(/Idú: 3/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Možno' })).not.toBeSelected();
    expect(device.api.requestsTo('DELETE', '/v1/club-events/event-1/attendance')).toHaveLength(1);
  });

  it('explains a full event', async () => {
    const device = await eventDevice();
    device.api
      .on('GET', '/v1/club-events/event-1', () => json(200, clubEvent('event-1')))
      .on('PUT', '/v1/club-events/event-1/attendance', () => problem(409, 'club_event_full'));

    await renderApp('/club-events/event-1');
    await press('Idem');

    expect(await screen.findByText('Podujatie je plné.')).toBeTruthy();
  });

  it('shows a cancelled event without answers', async () => {
    const device = await eventDevice();
    device.api.on('GET', '/v1/club-events/event-1', () =>
      json(200, clubEvent('event-1', { cancelledAt: '2026-12-01T10:00:00.000Z' })),
    );

    await renderApp('/club-events/event-1');

    expect(await screen.findByText('Toto podujatie je zrušené.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Idem' })).toBeNull();
  });

  it('shows an unknown event', async () => {
    const device = await eventDevice();
    device.api.on('GET', '/v1/club-events/event-1', () => problem(404, 'club_event_not_found'));

    await renderApp('/club-events/event-1');

    expect(await screen.findByText('Toto podujatie už neexistuje.')).toBeTruthy();
  });

  it('lists upcoming and past events', async () => {
    const device = await eventDevice();
    device.api.on('GET', '/v1/club-events', (request) =>
      queryOf(request).get('when') === 'past'
        ? json(200, {
            items: [
              clubEvent('event-old', {
                title: 'Jesenné čítanie',
                startsAt: new Date(2025, 9, 1, 18, 0).toISOString(),
              }),
            ],
            nextOffset: null,
          })
        : json(200, { items: [clubEvent('event-1')], nextOffset: null }),
    );

    await renderApp('/club-events');

    expect(await screen.findByText('Večer s Malým princom')).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Minulé' }));

    expect(await screen.findByText('Jesenné čítanie')).toBeTruthy();
    expect(screen.queryByText('Večer s Malým princom')).toBeNull();
  });

  it('lists who goes and who maybe goes', async () => {
    const device = await eventDevice();
    device.api.on('GET', '/v1/club-events/event-1/attendees', (request) =>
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

    await renderApp('/club-events/event-1/attendees');

    expect(await screen.findByText('Jana Nováková')).toBeTruthy();

    await fireEvent.press(screen.getByRole('tab', { name: 'Možno' }));

    expect(await screen.findByText('Peter Malý')).toBeTruthy();
    expect(screen.queryByText('Jana Nováková')).toBeNull();
  });
});
