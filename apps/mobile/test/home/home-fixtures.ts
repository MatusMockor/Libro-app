import type { components } from '@libro/contracts';
import { json, type FakeApi } from '../support/fake-api';

type Schemas = components['schemas'];

export const MY_USER_ID = '00000000-0000-4000-8000-000000000001';

export function profile(
  handle: string,
  overrides: Partial<Schemas['ProfileSummary']> = {},
): Schemas['ProfileSummary'] {
  return {
    userId: `00000000-0000-4000-8000-${handle.padStart(12, '0').slice(-12)}`,
    handle,
    displayName: null,
    avatar: null,
    avatarPreset: null,
    official: false,
    followedByMe: true,
    ...overrides,
  };
}

export const JANA = profile('jana', { displayName: 'Jana Nováková' });
export const PETER = profile('peter', { displayName: 'Peter Malý' });
export const LIBRO = profile('libro', { displayName: 'Libro Club', official: true });
export const ME = { ...profile('ja', { displayName: 'Ja' }), userId: MY_USER_ID };

export const MALY_PRINC = {
  id: '10000000-0000-4000-8000-000000000001',
  title: 'Malý princ',
  authors: [{ id: '20000000-0000-4000-8000-000000000001', name: 'Antoine de Saint-Exupéry' }],
};

export const KRAKATIT = {
  id: '10000000-0000-4000-8000-000000000002',
  title: 'Krakatit',
  authors: [{ id: '20000000-0000-4000-8000-000000000002', name: 'Karel Čapek' }],
};

export function liveSession(
  sessionId: string,
  overrides: Partial<Schemas['LiveReadingSession']> = {},
): Schemas['LiveReadingSession'] {
  return {
    sessionId,
    readingId: `reading-of-${sessionId}`,
    place: 'kaviareň Mlyn',
    status: 'active',
    startedAt: '2026-12-07T10:00:00.000Z',
    progressPage: 42,
    host: JANA,
    book: MALY_PRINC,
    participantCount: 0,
    joinedByMe: false,
    ...overrides,
  };
}

export function clubEvent(
  id: string,
  overrides: Partial<Schemas['ClubEvent']> = {},
): Schemas['ClubEvent'] {
  return {
    id,
    title: 'Večer s Malým princom',
    description: 'Prinesieme si obľúbené pasáže.',
    startsAt: new Date(2030, 4, 12, 18, 0).toISOString(),
    endsAt: null,
    placeName: 'Kníhkupectvo Pod hodinami',
    placeAddress: 'Hlavná 1, Košice',
    latitude: null,
    longitude: null,
    book: MALY_PRINC,
    photo: null,
    capacity: null,
    cancelledAt: null,
    goingCount: 3,
    maybeCount: 1,
    myAttendance: null,
    attendeesPreview: [JANA, PETER],
    ...overrides,
  };
}

export function post(id: string, overrides: Partial<Schemas['Post']> = {}): Schemas['Post'] {
  return {
    id,
    authorId: PETER.userId,
    author: PETER,
    text: 'Dnes som dočítal prvú kapitolu.',
    book: null,
    place: null,
    createdAt: '2026-12-06T09:00:00.000Z',
    likeCount: 2,
    likedByMe: false,
    reactions: [],
    photos: [],
    ...overrides,
  };
}

export function postActivity(
  item: Schemas['Post'],
  overrides: Partial<Schemas['Activity']> = {},
): Schemas['Activity'] {
  return {
    id: `activity-${item.id}`,
    kind: 'post',
    actorId: item.authorId,
    actor: item.author,
    createdAt: item.createdAt,
    post: item,
    reading: null,
    ...overrides,
  };
}

export function readingActivity(
  id: string,
  kind: 'reading_started' | 'book_finished',
  overrides: Partial<Schemas['Activity']> = {},
): Schemas['Activity'] {
  return {
    id,
    kind,
    actorId: JANA.userId,
    actor: JANA,
    createdAt: '2026-12-05T09:00:00.000Z',
    post: null,
    reading: { readingId: `reading-${id}`, book: KRAKATIT, review: null },
    ...overrides,
  };
}

export function growingTree(
  overrides: Partial<Schemas['ReadingTree']> = {},
): Schemas['ReadingTree'] {
  return {
    readingId: '30000000-0000-4000-8000-000000000001',
    workId: KRAKATIT.id,
    finished: false,
    finishedAt: null,
    tree: {
      treeEngineVersion: 1,
      stage: 'sapling',
      growth: 120,
      trunk: { height: 80, thickness: 10 },
      branches: [],
      leaves: [],
      flowers: [],
      fruits: [],
      decorations: [],
      stats: { countedSessions: 3, ignoredSessions: 1, countedSeconds: 5400 },
    },
    ...overrides,
  };
}

export const REACTIONS: Schemas['FeedReactions']['reactions'] = [
  { key: 'heart', emoji: '❤️' },
  { key: 'books', emoji: '📚' },
  { key: 'clap', emoji: '👏' },
];

export function quietHome(api: FakeApi): FakeApi {
  return api
    .on('GET', '/v1/me', () => json(200, { id: MY_USER_ID, email: 'reader@example.com' }))
    .on('GET', '/v1/club-events', () => json(200, { items: [], nextOffset: null }))
    .on('GET', '/v1/reading-sessions/live', () => json(200, { items: [], nextOffset: null }))
    .on('GET', '/v1/me/growing-trees', () => json(200, { items: [], nextOffset: null }))
    .on('GET', '/v1/feed/activity', () => json(200, { items: [], nextCursor: null }))
    .on('GET', '/v1/feed/reactions', () => json(200, { reactions: REACTIONS }));
}

export function queryOf(request: Request | undefined): URLSearchParams {
  return new URL(request?.url ?? 'http://invalid').searchParams;
}
