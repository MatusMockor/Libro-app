import type { components } from '@libro/contracts';
import type { ApiClient } from '../api';
import { settle, succeeded, type Outcome } from '../auth/outcome';
import { mapOutcome } from '../data/map-outcome';

const BOOK_NOT_FOUND = 'book_not_found';

export type ReadingTree = components['schemas']['ReadingTree'];
export type TreeStage = ReadingTree['tree']['stage'];

export interface BookSummary {
  readonly title: string;
  readonly authors: readonly { readonly name: string }[];
}

export interface GrowingTree {
  readonly reading: ReadingTree;
  readonly book: BookSummary | undefined;
}

export interface GrowingTrees {
  latest(): Promise<Outcome<GrowingTree | undefined>>;
}

export class HttpGrowingTrees implements GrowingTrees {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async latest(): Promise<Outcome<GrowingTree | undefined>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/me/growing-trees', { params: { query: { limit: 1 } } }),
    );
    if (!outcome.ok) {
      return outcome;
    }

    const reading = outcome.value.items[0];
    if (reading === undefined) {
      return succeeded(undefined);
    }

    const book = await this.bookOf(reading.workId);

    return mapOutcome(book, (value) => ({ reading, book: value }));
  }

  private async bookOf(workId: string): Promise<Outcome<BookSummary | undefined>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/books/{workId}', { params: { path: { workId } } }),
    );
    if (!outcome.ok && outcome.problem.code === BOOK_NOT_FOUND) {
      return succeeded(undefined);
    }

    return outcome;
  }
}
