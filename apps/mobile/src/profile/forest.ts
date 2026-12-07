import type { ApiClient } from '../api';
import { settle, succeeded, type Outcome } from '../auth/outcome';
import { nextOf, offsetOf, type Page, type PageCursor } from '../data/paging';
import type { Forests, TreeOwner } from './profile-services';
import type { ReadingTree, TreeBook, TreeEntry } from './profile-types';

export const FOREST_PAGE_SIZE = 20;

const BOOK_NOT_FOUND = 'book_not_found';
const UNAVAILABLE: TreeBook = { kind: 'unavailable' };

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
      items: outcome.value.items.map((tree) => ({
        tree,
        book: books.get(tree.workId) ?? UNAVAILABLE,
      })),
      next: nextOf(outcome.value.nextOffset),
    });
  }

  async tree(owner: TreeOwner, readingId: string): Promise<Outcome<TreeEntry>> {
    const outcome = await this.readingTree(owner, readingId);
    if (!outcome.ok) {
      return outcome;
    }

    const books = await this.booksOf([outcome.value.workId]);

    return succeeded({ tree: outcome.value, book: books.get(outcome.value.workId) ?? UNAVAILABLE });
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

  private async booksOf(workIds: readonly string[]): Promise<ReadonlyMap<string, TreeBook>> {
    const unique = [...new Set(workIds)];
    const books = await Promise.all(
      unique.map(async (workId) => [workId, await this.book(workId)] as const),
    );

    return new Map(books);
  }

  private async book(workId: string): Promise<TreeBook> {
    const outcome = await settle(() =>
      this.client.GET('/v1/books/{workId}', { params: { path: { workId } } }),
    );
    if (outcome.ok) {
      const { id, title, authors } = outcome.value;

      return { kind: 'found', book: { id, title, authors } };
    }

    return outcome.problem.code === BOOK_NOT_FOUND ? { kind: 'missing' } : UNAVAILABLE;
  }
}
