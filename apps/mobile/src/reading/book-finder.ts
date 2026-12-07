import type { ApiClient } from '../api';
import { settle, succeeded, type Outcome } from '../auth/outcome';
import type { BookPage, BookSummary } from './reading-types';

export const BOOK_PAGE_SIZE = 20;
export const SHELF_PAGE_SIZE = 50;

export interface BookFinder {
  search(query: string, offset: number): Promise<Outcome<BookPage>>;
  readingShelf(): Promise<Outcome<BookPage>>;
  find(workId: string): Promise<Outcome<BookSummary>>;
}

export class HttpBookFinder implements BookFinder {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  search(query: string, offset: number): Promise<Outcome<BookPage>> {
    return settle(() =>
      this.client.GET('/v1/books', {
        params: { query: { q: query, limit: BOOK_PAGE_SIZE, offset } },
      }),
    );
  }

  async readingShelf(): Promise<Outcome<BookPage>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/me/library', {
        params: { query: { shelf: 'reading', limit: SHELF_PAGE_SIZE } },
      }),
    );
    if (!outcome.ok) {
      return outcome;
    }

    return succeeded({
      items: outcome.value.items.flatMap((item) => (item.book === null ? [] : [item.book])),
      nextOffset: null,
    });
  }

  async find(workId: string): Promise<Outcome<BookSummary>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/books/{workId}', { params: { path: { workId } } }),
    );
    if (!outcome.ok) {
      return outcome;
    }

    const { id, title, authors } = outcome.value;

    return succeeded({ id, title, authors });
  }
}
