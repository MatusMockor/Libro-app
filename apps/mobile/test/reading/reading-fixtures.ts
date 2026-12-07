import type { components } from '@libro/contracts';
import { computeTree, type TreeInput } from '@libro/tree-engine';
import type { FakeApi } from '../support/fake-api';
import { json } from '../support/fake-api';

type ReadingSession = components['schemas']['ReadingSession'];
type ReadingTree = components['schemas']['ReadingTree'];

export const READING_ID = '6f1c2a7e-3b44-4d2a-9a8e-1f2b3c4d5e60';
export const SESSION_ID = '2d9e8f7a-6b5c-4a3d-8e2f-1a0b9c8d7e61';
export const WORK_ID = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c62';
export const OTHER_WORK_ID = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d63';
export const MEDIA_ID = '4e5f6a7b-8c9d-4e0f-9a1b-2c3d4e5f6a64';
export const STARTED_AT = '2026-12-07T08:00:00.000Z';

export const BOOK = {
  id: WORK_ID,
  title: 'Malý princ',
  authors: [{ id: '7c6d5e4f-3a2b-4c1d-8e9f-0a1b2c3d4e65', name: 'Antoine de Saint-Exupéry' }],
};

export const OTHER_BOOK = {
  id: OTHER_WORK_ID,
  title: 'Proces',
  authors: [{ id: '8d7e6f5a-4b3c-4d2e-9f0a-1b2c3d4e5f66', name: 'Franz Kafka' }],
};

export function readingSession(overrides: Partial<ReadingSession> = {}): ReadingSession {
  return {
    id: SESSION_ID,
    readingId: READING_ID,
    workId: WORK_ID,
    place: null,
    status: 'active',
    startedAt: STARTED_AT,
    endedAt: null,
    activeSeconds: 0,
    checkpoints: [],
    markedParts: [],
    groupHostSessionId: null,
    ...overrides,
  };
}

export function checkpoint(page: number, index = page) {
  return {
    id: `0c0c0c0c-0c0c-4c0c-8c0c-${String(index).padStart(12, '0')}`,
    page,
    recordedAt: STARTED_AT,
  };
}

type SessionInput = TreeInput['sessions'][number];

export const COUNTED_SESSION: SessionInput = {
  activeSeconds: 1800,
  checkpoints: [{ page: 30 }],
  markedParts: [{ kind: 'good', fromPage: 10, toPage: 20 }],
};

export function readingTree(sessions: readonly SessionInput[], finished = false): ReadingTree {
  return {
    readingId: READING_ID,
    workId: WORK_ID,
    finished,
    finishedAt: finished ? '2026-12-07T10:00:00.000Z' : null,
    tree: JSON.parse(
      JSON.stringify(computeTree({ seed: READING_ID, finished, sessions, decorations: [] })),
    ) as ReadingTree['tree'],
  };
}

type Book = typeof BOOK;

export function bookResponse(book: Book = BOOK) {
  return json(200, { ...book, editions: [] });
}

export function serveSession(
  api: FakeApi,
  session: ReadingSession,
  tree: ReadingTree,
  book: Book = BOOK,
): void {
  api.on('GET', `/v1/reading-sessions/${session.id}`, () => json(200, session));
  api.on('GET', `/v1/books/${session.workId}`, () => bookResponse(book));
  api.on('GET', `/v1/readings/${session.readingId}/tree`, () => json(200, tree));
}

export const PICKED_PHOTO = {
  uri: 'file:///cache/ImagePicker/3f2a9c51.jpeg',
  fileName: 'IMG_0042.HEIC',
  mimeType: 'image/jpeg',
  width: 1200,
  height: 1600,
};

export const PICKED_PHOTO_FILE_NAME = '3f2a9c51.jpeg';

export const PICKED_PHOTO_BYTES = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]);
