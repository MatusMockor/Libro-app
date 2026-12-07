import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { mapOutcome } from '../profile/map-outcome';
import { nextOf, offsetOf, type Page, type PageCursor } from '../profile/paging';
import type { LibraryItem, LibraryShelves, Shelf } from './library-shelves';

export const LIBRARY_PAGE_SIZE = 20;

export class HttpLibraryShelves implements LibraryShelves {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async shelf(shelf: Shelf, cursor: PageCursor | undefined): Promise<Outcome<Page<LibraryItem>>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/me/library', {
        params: { query: { shelf, limit: LIBRARY_PAGE_SIZE, offset: offsetOf(cursor) } },
      }),
    );

    return mapOutcome(outcome, (page) => ({ items: page.items, next: nextOf(page.nextOffset) }));
  }

  wantToRead(workId: string): Promise<Outcome<void>> {
    return settle(() =>
      this.client.PUT('/v1/me/library/want-to-read/{workId}', { params: { path: { workId } } }),
    );
  }

  removeFromWantToRead(workId: string): Promise<Outcome<void>> {
    return settle(() =>
      this.client.DELETE('/v1/me/library/want-to-read/{workId}', {
        params: { path: { workId } },
      }),
    );
  }
}
