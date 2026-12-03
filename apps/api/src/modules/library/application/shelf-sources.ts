import type { ReadingHistory, ShelvedReading } from '../../reading-sessions/index.js';
import type { LibraryPageQuery, Shelf, ShelfEntry } from '../domain/shelf.js';
import type { WantedBook } from '../domain/want-to-read.js';
import type { WantToReadRepository } from './want-to-read-repository.js';

export type ShelfSource = (userId: string, page: LibraryPageQuery) => Promise<ShelfEntry[]>;

export function shelfSourcesOf(
  wanted: WantToReadRepository,
  history: ReadingHistory,
): Record<Shelf, ShelfSource> {
  return {
    want_to_read: async (userId, page) => (await wanted.list(userId, page)).map(fromWantedBook),
    reading: async (userId, page) =>
      (await history.listShelf(userId, { finished: false, ...page })).map(fromReading),
    read: async (userId, page) =>
      (await history.listShelf(userId, { finished: true, ...page })).map(fromReading),
  };
}

function fromWantedBook({ workId, addedAt }: WantedBook): ShelfEntry {
  return { workId, addedAt, readingId: null, startedAt: null, finishedAt: null };
}

function fromReading({ readingId, workId, startedAt, finishedAt }: ShelvedReading): ShelfEntry {
  return { workId, addedAt: null, readingId, startedAt, finishedAt };
}
