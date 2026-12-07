import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { mapOutcome } from '../data/map-outcome';
import { nextOf, offsetOf, type Page, type PageCursor } from '../data/paging';
import type { BookFinder } from './profile-services';
import type { BookSummary } from './profile-types';

export const BOOK_SEARCH_LIMIT = 20;

export class HttpBookFinder implements BookFinder {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async search(query: string, cursor: PageCursor | undefined): Promise<Outcome<Page<BookSummary>>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/books', {
        params: { query: { q: query, limit: BOOK_SEARCH_LIMIT, offset: offsetOf(cursor) } },
      }),
    );

    return mapOutcome(outcome, (page) => ({ items: page.items, next: nextOf(page.nextOffset) }));
  }
}
