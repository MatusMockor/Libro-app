import type { ApiClient } from '../api';
import { settle, succeeded, type Outcome } from '../auth/outcome';
import { mapOutcome } from './map-outcome';
import { nextOf, offsetOf, type Page, type PageCursor } from './paging';
import type { Forests, TreeOwner } from './profile-services';
import type { ReadingTree, TopBook } from './profile-types';

export const FOREST_PAGE_SIZE = 20;

export interface TreeEntry {
  readonly tree: ReadingTree;
  readonly book: TopBook | null;
}

interface TreePage {
  readonly items: ReadingTree[];
  readonly nextOffset: number | null;
}

export class HttpForests implements Forests {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async forest(
    owner: TreeOwner,
    cursor: PageCursor | undefined,
  ): Promise<Outcome<Page<TreeEntry>>> {
    const outcome = await this.forestPage(owner, offsetOf(cursor));
    if (!outcome.ok) {
      return outcome;
    }

    const books = await this.booksOf(outcome.value.items.map((tree) => tree.workId));

    return succeeded({
      items: outcome.value.items.map((tree) => ({ tree, book: books.get(tree.workId) ?? null })),
      next: nextOf(outcome.value.nextOffset),
    });
  }

  async tree(owner: TreeOwner, readingId: string): Promise<Outcome<TreeEntry>> {
    const outcome = await this.readingTree(owner, readingId);
    if (!outcome.ok) {
      return outcome;
    }

    const books = await this.booksOf([outcome.value.workId]);

    return succeeded({ tree: outcome.value, book: books.get(outcome.value.workId) ?? null });
  }

  private forestPage(owner: TreeOwner, offset: number): Promise<Outcome<TreePage>> {
    const query = { limit: FOREST_PAGE_SIZE, offset };
    if (owner.kind === 'me') {
      return settle(() => this.client.GET('/v1/me/forest', { params: { query } }));
    }

    return settle(() =>
      this.client.GET('/v1/profiles/{userId}/forest', {
        params: { path: { userId: owner.userId }, query },
      }),
    );
  }

  private readingTree(owner: TreeOwner, readingId: string): Promise<Outcome<ReadingTree>> {
    if (owner.kind === 'me') {
      return settle(() =>
        this.client.GET('/v1/readings/{readingId}/tree', { params: { path: { readingId } } }),
      );
    }

    return settle(() =>
      this.client.GET('/v1/profiles/{userId}/readings/{readingId}/tree', {
        params: { path: { userId: owner.userId, readingId } },
      }),
    );
  }

  private async booksOf(workIds: readonly string[]): Promise<ReadonlyMap<string, TopBook>> {
    const unique = [...new Set(workIds)];
    const books = await Promise.all(unique.map((workId) => this.book(workId)));

    return new Map(books.flatMap((book) => (book === undefined ? [] : [[book.id, book]])));
  }

  private async book(workId: string): Promise<TopBook | undefined> {
    const outcome = await settle(() =>
      this.client.GET('/v1/books/{workId}', { params: { path: { workId } } }),
    );
    const book = mapOutcome(outcome, ({ id, title, authors }) => ({ id, title, authors }));

    return book.ok ? book.value : undefined;
  }
}
