import type { components } from '@libro/contracts';
import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { mapOutcome } from '../data/map-outcome';

export type BookCandidate = components['schemas']['BookCandidate'];

export type CatalogueBook = components['schemas']['BookSearch']['items'][number];

export const BOOK_CANDIDATE_LIMIT = 10;

export const FEW_LOCAL_RESULTS = 5;

export interface BookCandidates {
  search(query: string): Promise<Outcome<readonly BookCandidate[]>>;
  adopt(candidate: BookCandidate): Promise<Outcome<CatalogueBook>>;
}

export class HttpBookCandidates implements BookCandidates {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async search(query: string): Promise<Outcome<readonly BookCandidate[]>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/books/candidates', {
        params: { query: { q: query, limit: BOOK_CANDIDATE_LIMIT } },
      }),
    );

    return mapOutcome(outcome, (page) => page.items);
  }

  async adopt(candidate: BookCandidate): Promise<Outcome<CatalogueBook>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/books/by-isbn/{isbn}', {
        params: { path: { isbn: candidate.isbn13 } },
      }),
    );

    return mapOutcome(outcome, ({ id, title, authors }) => ({ id, title, authors }));
  }
}
