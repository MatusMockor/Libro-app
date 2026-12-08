import type { components } from '@libro/contracts';
import { json, type FakeApi } from '../support/fake-api';

type Schemas = components['schemas'];

export const MY_ID = '0b7e7f5c-4a8e-4c43-9a51-2f1c0f3f4a10';
export const JANA_ID = '7d0c2a8e-1f3b-4c5d-9e6f-0a1b2c3d4e5f';
export const PETER_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
export const WORK_ID = '3c2b1a09-8f7e-4d6c-9b5a-4f3e2d1c0b9a';
export const OTHER_WORK_ID = '5e4d3c2b-1a09-4f8e-8d7c-6b5a4f3e2d1c';
export const READING_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';
export const MEDIA_ID = 'f0e1d2c3-b4a5-4968-8776-655443322110';

export const BOOK = {
  id: WORK_ID,
  title: 'Malý princ',
  authors: [{ id: '11111111-2222-4333-8444-555555555555', name: 'Antoine de Saint-Exupéry' }],
};

export const OTHER_BOOK = {
  id: OTHER_WORK_ID,
  title: 'Proces',
  authors: [{ id: '66666666-7777-4888-9999-000000000000', name: 'Franz Kafka' }],
};

export function ownProfile(overrides: Partial<Schemas['OwnProfile']> = {}): Schemas['OwnProfile'] {
  return {
    userId: MY_ID,
    handle: 'citatel123456',
    displayName: 'Mária',
    bio: 'Čítam pomaly a rada.',
    favouriteQuote: 'Správne vidíme len srdcom.',
    favouriteCafe: 'Kaviareň pod Lipou',
    favouriteGenres: ['classics', 'poetry'],
    topBooks: [BOOK],
    avatar: null,
    avatarPreset: null,
    official: false,
    followerCount: 4,
    followingCount: 7,
    followedByMe: false,
    blockedByMe: false,
    followListsVisibility: 'everyone',
    ...overrides,
  };
}

export function profile(overrides: Partial<Schemas['Profile']> = {}): Schemas['Profile'] {
  return {
    userId: JANA_ID,
    handle: 'jana.novakova',
    displayName: 'Jana Nováková',
    bio: null,
    favouriteQuote: null,
    favouriteCafe: null,
    favouriteGenres: [],
    topBooks: [],
    avatar: null,
    avatarPreset: 'avatar_03',
    official: true,
    followerCount: 10,
    followingCount: 2,
    followedByMe: false,
    blockedByMe: false,
    ...overrides,
  };
}

export function summary(
  overrides: Partial<Schemas['ProfileSummary']> = {},
): Schemas['ProfileSummary'] {
  return {
    userId: JANA_ID,
    handle: 'jana.novakova',
    displayName: 'Jana Nováková',
    avatar: null,
    avatarPreset: null,
    official: false,
    followedByMe: false,
    ...overrides,
  };
}

export function readingTree(
  overrides: Partial<Schemas['ReadingTree']> = {},
): Schemas['ReadingTree'] {
  return {
    readingId: READING_ID,
    workId: WORK_ID,
    finished: true,
    finishedAt: '2026-11-20T18:30:00.000Z',
    tree: {
      treeEngineVersion: 1,
      stage: 'young',
      growth: 640,
      trunk: { height: 200, thickness: 20 },
      branches: [],
      leaves: [],
      flowers: [],
      fruits: [],
      decorations: [
        { id: 'insight:1', kind: 'insight', branchId: null, position: 500 },
        { id: 'congratulation:2', kind: 'congratulation', branchId: null, position: 300 },
        { id: 'congratulation:3', kind: 'congratulation', branchId: null, position: 700 },
      ],
      stats: { countedSessions: 6, ignoredSessions: 1, countedSeconds: 9000 },
    },
    ...overrides,
  };
}

export function review(overrides: Partial<Schemas['Review']> = {}): Schemas['Review'] {
  return {
    readingId: READING_ID,
    readerId: MY_ID,
    reader: null,
    book: BOOK,
    rating: 4,
    text: 'Krásna a smutná zároveň.',
    finishedAt: '2026-11-20T18:30:00.000Z',
    createdAt: '2026-11-21T08:00:00.000Z',
    updatedAt: '2026-11-21T08:00:00.000Z',
    photo: null,
    ...overrides,
  };
}

export function libraryItem(
  overrides: Partial<Schemas['LibraryItem']> = {},
): Schemas['LibraryItem'] {
  return {
    workId: WORK_ID,
    book: BOOK,
    addedAt: '2026-11-02T10:00:00.000Z',
    readingId: null,
    startedAt: null,
    finishedAt: null,
    ...overrides,
  };
}

export function catalogueBook(book: typeof BOOK) {
  return { ...book, editions: [] };
}

export function page<T>(items: readonly T[], nextOffset: number | null = null) {
  return { items, nextOffset };
}

export function servesOwnProfile(
  api: FakeApi,
  overrides: Partial<Schemas['OwnProfile']> = {},
): void {
  api.on('GET', '/v1/me/profile', () => json(200, ownProfile(overrides)));
  api.on('GET', '/v1/me', () => json(200, { id: MY_ID, email: 'reader@example.com' }));
}

export function servesBooks(api: FakeApi): void {
  api.on('GET', `/v1/books/${WORK_ID}`, () => json(200, catalogueBook(BOOK)));
  api.on('GET', `/v1/books/${OTHER_WORK_ID}`, () => json(200, catalogueBook(OTHER_BOOK)));
}

export function queryOf(request: Request | undefined, name: string): string | null | undefined {
  return request === undefined ? undefined : new URL(request.url).searchParams.get(name);
}
