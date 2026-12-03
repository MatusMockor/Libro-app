import type { WorkSummary } from '../../books/index.js';

export const SHELVES = ['want_to_read', 'reading', 'read'] as const;

export type Shelf = (typeof SHELVES)[number];

export const LIBRARY_PAGE_MAX_OFFSET = 1000;

export interface LibraryPageQuery {
  readonly limit: number;
  readonly offset: number;
}

export interface ShelfEntry {
  readonly workId: string;
  readonly addedAt: Date | null;
  readonly readingId: string | null;
  readonly startedAt: Date | null;
  readonly finishedAt: Date | null;
}

export interface LibraryItem extends ShelfEntry {
  readonly book: WorkSummary | null;
}

export interface LibraryPage {
  readonly items: readonly LibraryItem[];
  readonly nextOffset: number | null;
}
