import type { ApiClient } from '../api';
import { settle, succeeded, type Outcome } from '../auth/outcome';
import type { BookPage, BookSummary } from './reading-types';

export const SHELF_PAGE_SIZE = 50;
export const RECENTLY_FINISHED_COUNT = 3;

export interface FinishedReading {
  readonly readingId: string;
  readonly book: BookSummary | undefined;
}

export interface Library {
  readingShelf(offset: number): Promise<Outcome<BookPage>>;
  recentlyFinished(): Promise<Outcome<readonly FinishedReading[]>>;
}

export class HttpLibrary implements Library {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async readingShelf(offset: number): Promise<Outcome<BookPage>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/me/library', {
        params: { query: { shelf: 'reading', limit: SHELF_PAGE_SIZE, offset } },
      }),
    );
    if (!outcome.ok) {
      return outcome;
    }

    return succeeded({
      items: outcome.value.items.flatMap((item) => (item.book === null ? [] : [item.book])),
      nextOffset: outcome.value.nextOffset,
    });
  }

  async recentlyFinished(): Promise<Outcome<readonly FinishedReading[]>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/me/library', {
        params: { query: { shelf: 'read', limit: RECENTLY_FINISHED_COUNT } },
      }),
    );
    if (!outcome.ok) {
      return outcome;
    }

    return succeeded(
      outcome.value.items.flatMap((item) =>
        item.readingId === null
          ? []
          : [{ readingId: item.readingId, book: item.book ?? undefined }],
      ),
    );
  }
}
