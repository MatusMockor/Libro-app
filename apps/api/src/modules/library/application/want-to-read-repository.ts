import type { LibraryPageQuery } from '../domain/shelf.js';
import type { WantedBook, WantToReadOutcome } from '../domain/want-to-read.js';

export const WANT_TO_READ_REPOSITORY = Symbol('WANT_TO_READ_REPOSITORY');

export interface NewWantedBook {
  readonly userId: string;
  readonly workId: string;
  readonly limit: number;
}

export interface WantToReadRepository {
  add(book: NewWantedBook): Promise<WantToReadOutcome>;
  remove(userId: string, workId: string): Promise<void>;
  list(userId: string, page: LibraryPageQuery): Promise<WantedBook[]>;
  deleteAllOf(userId: string): Promise<void>;
}
