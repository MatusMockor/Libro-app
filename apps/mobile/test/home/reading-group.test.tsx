import { describe, expect, it } from '@jest/globals';
import { screen } from 'expo-router/testing-library';
import { bodyOf, json, problem } from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import { JANA, MALY_PRINC, ME, PETER, quietHome } from './home-fixtures';

function member(sessionId: string, reader: typeof JANA, joinedAt: string | null = null) {
  return {
    sessionId,
    readingId: `reading-${sessionId}`,
    place: null,
    status: 'active',
    startedAt: '2026-12-07T10:00:00.000Z',
    progressPage: 12,
    reader,
    joinedAt,
  };
}

const GROUP = {
  book: MALY_PRINC,
  host: member('host-session', JANA),
  participants: [member('peter-session', PETER, '2026-12-07T10:05:00.000Z')],
};

async function groupDevice(currentSessionId: string | undefined) {
  const device = await prepareDevice({ signedIn: true });
  quietHome(device.api).on('GET', '/v1/reading-sessions/current', () =>
    currentSessionId === undefined
      ? problem(404, 'reading_session_not_found')
      : json(200, { id: currentSessionId }),
  );

  return device;
}

describe('reading group', () => {
  it('opens the group of a live reader from home', async () => {
    const device = await groupDevice(undefined);
    device.api
      .on('GET', '/v1/reading-sessions/live', () =>
        json(200, {
          items: [
            {
              sessionId: 'host-session',
              readingId: 'reading-host-session',
              place: null,
              status: 'active',
              startedAt: '2026-12-07T10:00:00.000Z',
              progressPage: null,
              host: JANA,
              book: MALY_PRINC,
              participantCount: 1,
              joinedByMe: false,
            },
          ],
          nextOffset: null,
        }),
      )
      .on('GET', '/v1/reading-sessions/host-session/group', () => json(200, GROUP));

    await renderApp();
    await press('Skupina: Jana Nováková');

    expect(await screen.findByText('Peter Malý')).toBeTruthy();
    expect(screen.getByText('vedie skupinu · strana 12')).toBeTruthy();
    expect(screen).toHavePathname('/reading-groups/host-session');
  });

  it('joins the group as an outsider', async () => {
    const device = await groupDevice(undefined);
    device.api
      .on('GET', '/v1/reading-sessions/host-session/group', () => json(200, GROUP))
      .on('POST', '/v1/reading-sessions/host-session/join', () => json(201, {}));

    await renderApp('/reading-groups/host-session');
    await press('Pridať sa');

    expect(await screen.findByText('Čítanie')).toBeTruthy();
    expect(screen).toHavePathname('/reading-session');
  });

  it('leaves the group with my own session', async () => {
    const device = await groupDevice('my-session');
    device.api
      .on(
        'GET',
        '/v1/reading-sessions/host-session/group',
        () =>
          json(200, {
            ...GROUP,
            participants: [...GROUP.participants, member('my-session', ME, '2026-12-07T10:10:00Z')],
          }),
        () => json(200, GROUP),
      )
      .on('POST', '/v1/reading-sessions/my-session/leave', () => json(200, { id: 'my-session' }));

    await renderApp('/reading-groups/host-session');

    expect(await screen.findByText('To si ty')).toBeTruthy();
    await press('Opustiť skupinu');

    expect(await screen.findByRole('button', { name: 'Pridať sa' })).toBeTruthy();
    expect(screen.queryByText('To si ty')).toBeNull();
    expect(device.api.requestsTo('POST', '/v1/reading-sessions/my-session/leave')).toHaveLength(1);
  });

  it('tells the host that they lead the group', async () => {
    const device = await groupDevice('host-session');
    device.api.on('GET', '/v1/reading-sessions/host-session/group', () => json(200, GROUP));

    await renderApp('/reading-groups/host-session');

    expect(
      await screen.findByText('Túto skupinu vedieš ty. Ostatní sa pridávajú k tvojmu čítaniu.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pridať sa' })).toBeNull();
  });

  it('sends an insight to a member of the group and returns', async () => {
    const device = await groupDevice(undefined);
    device.api
      .on('GET', '/v1/reading-sessions/host-session/group', () => json(200, GROUP))
      .on('POST', '/v1/readings/reading-peter-session/insights', () => json(201, {}));

    await renderApp('/reading-groups/host-session');
    expect(
      await screen.findByRole('button', { name: 'Pridať myšlienku: Jana Nováková' }),
    ).toBeTruthy();
    await press('Pridať myšlienku: Peter Malý');

    expect(
      await screen.findByText('Krátka myšlienka ku knihe Malý princ ozdobí strom čitateľa.'),
    ).toBeTruthy();
    await typeInto('Tvoja myšlienka', '  Kapitola o líške ma dostala.  ');
    await press('Poslať myšlienku');

    expect(await screen.findByText('Peter Malý')).toBeTruthy();
    expect(screen).toHavePathname('/reading-groups/host-session');
    expect(
      await bodyOf(device.api.requestsTo('POST', '/v1/readings/reading-peter-session/insights')[0]),
    ).toEqual({ text: 'Kapitola o líške ma dostala.' });
  });

  it('explains the insight limit', async () => {
    const device = await groupDevice(undefined);
    device.api.on('POST', '/v1/readings/reading-1/insights', () =>
      problem(409, 'insight_limit_reached'),
    );

    await renderApp('/insight/reading-1');
    await typeInto('Tvoja myšlienka', 'Ešte jedna.');
    await press('Poslať myšlienku');

    expect(await screen.findByText('K tomuto čítaniu už máš tri myšlienky.')).toBeTruthy();
  });
});
