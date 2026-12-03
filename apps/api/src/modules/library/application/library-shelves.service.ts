import { Inject, Injectable } from '@nestjs/common';
import { BOOK_CATALOGUE, type BookCatalogue, type WorkSummary } from '../../books/index.js';
import { READING_HISTORY, type ReadingHistory } from '../../reading-sessions/index.js';
import {
  LIBRARY_PAGE_MAX_OFFSET,
  type LibraryPage,
  type LibraryPageQuery,
  type Shelf,
  type ShelfEntry,
} from '../domain/shelf.js';
import { shelfSourcesOf, type ShelfSource } from './shelf-sources.js';
import { WANT_TO_READ_REPOSITORY, type WantToReadRepository } from './want-to-read-repository.js';

const NO_BOOKS: ReadonlyMap<string, WorkSummary> = new Map();

@Injectable()
export class LibraryShelvesService {
  private readonly sources: Record<Shelf, ShelfSource>;

  constructor(
    @Inject(WANT_TO_READ_REPOSITORY) wanted: WantToReadRepository,
    @Inject(READING_HISTORY) history: ReadingHistory,
    @Inject(BOOK_CATALOGUE) private readonly catalogue: BookCatalogue,
  ) {
    this.sources = shelfSourcesOf(wanted, history);
  }

  async page(
    userId: string,
    shelf: Shelf,
    { limit, offset }: LibraryPageQuery,
  ): Promise<LibraryPage> {
    const found = await this.sources[shelf](userId, { limit: limit + 1, offset });
    const entries = found.slice(0, limit);
    const nextOffset = offset + limit;
    const hasNextPage = found.length > limit && nextOffset <= LIBRARY_PAGE_MAX_OFFSET;
    const books = await this.booksOf(entries);

    return {
      items: entries.map((entry) => ({ ...entry, book: books.get(entry.workId) ?? null })),
      nextOffset: hasNextPage ? nextOffset : null,
    };
  }

  private booksOf(entries: readonly ShelfEntry[]): Promise<ReadonlyMap<string, WorkSummary>> {
    if (entries.length === 0) {
      return Promise.resolve(NO_BOOKS);
    }

    return this.catalogue.findWorkSummaries(entries.map(({ workId }) => workId));
  }
}
