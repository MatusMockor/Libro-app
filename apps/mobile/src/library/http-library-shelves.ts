import type { ApiClient, SessionBoundClients } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import type { SessionGenerations } from '../auth/session-ports';
import { mapOutcome } from '../data/map-outcome';
import { nextOf, offsetOf, type Page, type PageCursor } from '../data/paging';
import type { LibraryItem, LibraryShelves, Shelf } from './library-shelves';

export const LIBRARY_PAGE_SIZE = 20;

export type LibrarySessions = Pick<SessionGenerations, 'currentGeneration'>;

export class HttpLibraryShelves implements LibraryShelves {
  private readonly clients: SessionBoundClients;
  private readonly sessions: LibrarySessions;
  private readonly runningChanges = new Map<Promise<unknown>, number>();

  constructor(clients: SessionBoundClients, sessions: LibrarySessions) {
    this.clients = clients;
    this.sessions = sessions;
  }

  async shelf(shelf: Shelf, cursor: PageCursor | undefined): Promise<Outcome<Page<LibraryItem>>> {
    const generation = this.sessions.currentGeneration();
    const client = this.clients.boundTo(generation);
    await Promise.allSettled(this.changesOf(generation));
    const outcome = await settle(() =>
      client.GET('/v1/me/library', {
        params: { query: { shelf, limit: LIBRARY_PAGE_SIZE, offset: offsetOf(cursor) } },
      }),
    );

    return mapOutcome(outcome, (page) => ({ items: page.items, next: nextOf(page.nextOffset) }));
  }

  wantToRead(workId: string): Promise<Outcome<void>> {
    return this.change((client) =>
      settle(() =>
        client.PUT('/v1/me/library/want-to-read/{workId}', { params: { path: { workId } } }),
      ),
    );
  }

  removeFromWantToRead(workId: string): Promise<Outcome<void>> {
    return this.change((client) =>
      settle(() =>
        client.DELETE('/v1/me/library/want-to-read/{workId}', { params: { path: { workId } } }),
      ),
    );
  }

  private change<T>(send: (client: ApiClient) => Promise<T>): Promise<T> {
    const generation = this.sessions.currentGeneration();
    const running = send(this.clients.boundTo(generation));
    const forget = () => {
      this.runningChanges.delete(running);
    };
    this.runningChanges.set(running, generation);
    void running.then(forget, forget);

    return running;
  }

  private changesOf(generation: number): Promise<unknown>[] {
    return [...this.runningChanges]
      .filter(([, changedIn]) => changedIn === generation)
      .map(([running]) => running);
  }
}
