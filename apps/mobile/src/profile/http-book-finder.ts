import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { mapOutcome } from './map-outcome';
import type { BookFinder } from './profile-services';
import type { BookSummary } from './profile-types';

export const BOOK_SEARCH_LIMIT = 20;
export const MIN_BOOK_QUERY_LENGTH = 2;

export class HttpBookFinder implements BookFinder {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async search(query: string): Promise<Outcome<readonly BookSummary[]>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/books', { params: { query: { q: query, limit: BOOK_SEARCH_LIMIT } } }),
    );

    return mapOutcome(outcome, (page) => page.items);
  }
}
