import { describe, expect, it } from '@jest/globals';
import type { components } from '@libro/contracts';
import { screen } from 'expo-router/testing-library';
import { bodyOf, json, networkFailure, noContent, problem } from '../support/fake-api';
import { press, typeInto } from '../support/screen-actions';
import { prepareDevice, renderApp } from '../support/test-app';
import {
  insight,
  JANA,
  liveSession,
  MALY_PRINC,
  ME,
  ownSession,
  PETER,
  profile,
  quietHome,
  serveOwnSession,
  uuidFor,
} from './home-fixtures';

type GroupMember = components['schemas']['ReadingGroupMember'];

const HOST_SESSION = uuidFor('host-session');
const PETER_SESSION = uuidFor('peter-session');
const MY_SESSION = uuidFor('my-session');

function member(
  sessionId: string,
  reader: GroupMember['reader'],
  joinedAt: string | null = null,
): GroupMember {
  return {
    sessionId,
    readingId: uuidFor(`reading-${sessionId}`),
    place: null,
    status: 'active',
    startedAt: '2026-12-07T10:00:00.000Z',
    progressPage: 12,
    reader,
    joinedAt,
  };
}

const GROUP: components['schemas']['ReadingGroup'] = {
  book: MALY_PRINC,
  host: member(HOST_SESSION, JANA),
  participants: [member(PETER_SESSION, PETER, '2026-12-07T10:05:00.000Z')],
};

const GROUP_PATH = `/v1/reading-sessions/${HOST_SESSION}/group`;

async function groupDevice(currentSessionId: string | undefined) {
  const device = await prepareDevice({ signedIn: true });
  quietHome(device.api).on('GET', '/v1/reading-sessions/current', () =>
    currentSessionId === undefined
      ? problem(404, 'reading_session_not_found')
      : json(200, ownSession(currentSessionId)),
  );

  return device;
}

describe('reading group', () => {
  it('opens the group of a live reader from home', async () => {
    const device = await groupDevice(undefined);
    device.api
      .on('GET', '/v1/reading-sessions/live', () =>
        json(200, {
          items: [liveSession(HOST_SESSION, { participantCount: 1, progressPage: null })],
          nextOffset: null,
        }),
      )
      .on('GET', GROUP_PATH, () => json(200, GROUP));

    await renderApp();
    await press('Skupina: Jana Nováková');

    expect(await screen.findByText('Peter Malý')).toBeTruthy();
    expect(screen.getByText('vedie skupinu · strana 12')).toBeTruthy();
    expect(screen).toHavePathname(`/reading-groups/${HOST_SESSION}`);
  });

  it('joins the group as an outsider', async () => {
    const device = await groupDevice(undefined);
    const joined = ownSession(MY_SESSION, { groupHostSessionId: HOST_SESSION });
    serveOwnSession(device.api, joined)
      .on('GET', GROUP_PATH, () => json(200, GROUP))
      .on('POST', `/v1/reading-sessions/${HOST_SESSION}/join`, () => json(201, joined));

    await renderApp(`/reading-groups/${HOST_SESSION}`);
    await press('Pridať sa');

    expect(await screen.findByRole('button', { name: 'Ukončiť sedenie' })).toBeTruthy();
    expect(screen).toHavePathname(`/reading-session/${MY_SESSION}`);
  });

  it('leaves the group and offers to return to my own reading', async () => {
    const device = await groupDevice(MY_SESSION);
    device.api
      .on(
        'GET',
        GROUP_PATH,
        () =>
          json(200, {
            ...GROUP,
            participants: [
              ...GROUP.participants,
              member(MY_SESSION, ME, '2026-12-07T10:10:00.000Z'),
            ],
          }),
        () => json(200, GROUP),
      )
      .on('POST', `/v1/reading-sessions/${MY_SESSION}/leave`, () =>
        json(200, ownSession(MY_SESSION)),
      );

    await renderApp(`/reading-groups/${HOST_SESSION}`);

    expect(await screen.findByText('To si ty')).toBeTruthy();
    await press('Opustiť skupinu');

    expect(await screen.findByRole('button', { name: 'Späť k čítaniu' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pridať sa' })).toBeNull();
    expect(screen.queryByText('To si ty')).toBeNull();
    expect(device.api.requestsTo('POST', `/v1/reading-sessions/${MY_SESSION}/leave`)).toHaveLength(
      1,
    );
  });

  it('tells the host that they lead the group', async () => {
    const device = await groupDevice(HOST_SESSION);
    device.api.on('GET', GROUP_PATH, () => json(200, { ...GROUP, participants: [] }));

    await renderApp(`/reading-groups/${HOST_SESSION}`);

    expect(
      await screen.findByText('Túto skupinu vedieš ty. Ostatní sa pridávajú k tvojmu čítaniu.'),
    ).toBeTruthy();
    expect(screen.getByText('Zatiaľ sa k tebe nikto nepridal.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pridať sa' })).toBeNull();
  });

  it('describes a group without visible participants neutrally', async () => {
    const device = await groupDevice(undefined);
    device.api.on('GET', GROUP_PATH, () => json(200, { ...GROUP, participants: [] }));

    await renderApp(`/reading-groups/${HOST_SESSION}`);

    expect(await screen.findByText('Ďalších čitateľov tejto skupiny teraz nevidíš.')).toBeTruthy();
  });

  it('holds back membership actions until my own reading is known', async () => {
    const device = await groupDevice(undefined);
    device.api
      .on('GET', '/v1/reading-sessions/current', networkFailure, () =>
        json(200, ownSession(PETER_SESSION)),
      )
      .on('GET', GROUP_PATH, () => json(200, GROUP));

    await renderApp(`/reading-groups/${HOST_SESSION}`);

    expect(await screen.findByText('Nepodarilo sa zistiť, či v tejto skupine čítaš.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pridať sa' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pridať myšlienku: Peter Malý' })).toBeNull();
    await press('Skúsiť znova');

    expect(await screen.findByRole('button', { name: 'Opustiť skupinu' })).toBeTruthy();
    expect(screen.getByText('To si ty')).toBeTruthy();
  });

  it('offers insights only to members I follow', async () => {
    const device = await groupDevice(undefined);
    const stranger = profile('cudzi', { displayName: 'Cudzí čitateľ', followedByMe: false });
    device.api.on('GET', GROUP_PATH, () =>
      json(200, {
        ...GROUP,
        participants: [...GROUP.participants, member(uuidFor('stranger'), stranger)],
      }),
    );

    await renderApp(`/reading-groups/${HOST_SESSION}`);

    expect(await screen.findByText('Cudzí čitateľ')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Pridať myšlienku: Peter Malý' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pridať myšlienku: Cudzí čitateľ' })).toBeNull();
  });

  it('sends an insight to a member of the group and returns', async () => {
    const device = await groupDevice(undefined);
    const readingId = uuidFor(`reading-${PETER_SESSION}`);
    device.api
      .on('GET', GROUP_PATH, () => json(200, GROUP))
      .on('POST', `/v1/readings/${readingId}/insights`, () =>
        json(201, insight(readingId, 'Kapitola o líške ma dostala.')),
      );

    await renderApp(`/reading-groups/${HOST_SESSION}`);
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
    expect(screen).toHavePathname(`/reading-groups/${HOST_SESSION}`);
    expect(
      await bodyOf(device.api.requestsTo('POST', `/v1/readings/${readingId}/insights`)[0]),
    ).toEqual({ text: 'Kapitola o líške ma dostala.' });
  });

  it('explains the insight limit', async () => {
    const device = await groupDevice(undefined);
    const readingId = uuidFor('reading-1');
    device.api.on('POST', `/v1/readings/${readingId}/insights`, () =>
      problem(409, 'insight_limit_reached'),
    );

    await renderApp(`/insight/${readingId}`);
    await typeInto('Tvoja myšlienka', 'Ešte jedna.');
    await press('Poslať myšlienku');

    expect(await screen.findByText('K tomuto čítaniu už máš tri myšlienky.')).toBeTruthy();
  });

  it('keeps the draft and offers a congratulation when the book was finished meanwhile', async () => {
    const device = await groupDevice(undefined);
    const readingId = uuidFor('reading-1');
    device.api
      .on('POST', `/v1/readings/${readingId}/insights`, () => problem(409, 'reading_finished'))
      .on('PUT', `/v1/readings/${readingId}/congratulation`, () => noContent());

    await renderApp(`/insight/${readingId}`);
    await typeInto('Tvoja myšlienka', 'Ešte jedna.');
    await press('Poslať myšlienku');

    expect(await screen.findByText('Kniha je už dočítaná, pošli radšej gratuláciu.')).toBeTruthy();
    expect(screen.getByDisplayValue('Ešte jedna.')).toBeTruthy();
    await press('Zablahoželať k dočítaniu');

    expect(await screen.findByText('Gratulácia odoslaná')).toBeTruthy();
  });
});
