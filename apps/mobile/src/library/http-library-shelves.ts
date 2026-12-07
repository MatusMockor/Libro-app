import { SESSION_CHANGED, type ApiClient } from '../api';
import { clientProblem, failed, settle, type Outcome } from '../auth/outcome';
import type { SessionGenerations } from '../auth/session-ports';
import { mapOutcome } from '../profile/map-outcome';
import { nextOf, offsetOf, type Page, type PageCursor } from '../profile/paging';
import type { LibraryItem, LibraryShelves, Shelf } from './library-shelves';

export const LIBRARY_PAGE_SIZE = 20;

export type LibrarySessions = Pick<SessionGenerations, 'currentGeneration' | 'isCurrent'>;

export class HttpLibraryShelves implements LibraryShelves {
  private readonly client: ApiClient;
  private readonly sessions: LibrarySessions;
  private readonly runningChanges = new Map<Promise<unknown>, number>();

  constructor(client: ApiClient, sessions: LibrarySessions) {
    this.client = client;
    this.sessions = sessions;
  }

  async shelf(shelf: Shelf, cursor: PageCursor | undefined): Promise<Outcome<Page<LibraryItem>>> {
    const generation = this.sessions.currentGeneration();
    await Promise.allSettled(this.changesOf(generation));
    if (!this.sessions.isCurrent(generation)) {
      return failed(clientProblem(SESSION_CHANGED));
    }

    const outcome = await settle(() =>
      this.client.GET('/v1/me/library', {
        params: { query: { shelf, limit: LIBRARY_PAGE_SIZE, offset: offsetOf(cursor) } },
      }),
    );

    return mapOutcome(outcome, (page) => ({ items: page.items, next: nextOf(page.nextOffset) }));
  }

  wantToRead(workId: string): Promise<Outcome<void>> {
    return this.change(
      settle(() =>
        this.client.PUT('/v1/me/library/want-to-read/{workId}', { params: { path: { workId } } }),
      ),
    );
  }

  removeFromWantToRead(workId: string): Promise<Outcome<void>> {
    return this.change(
      settle(() =>
        this.client.DELETE('/v1/me/library/want-to-read/{workId}', {
          params: { path: { workId } },
        }),
      ),
    );
  }

  private change<T>(running: Promise<T>): Promise<T> {
    const forget = () => {
      this.runningChanges.delete(running);
    };
    this.runningChanges.set(running, this.sessions.currentGeneration());
    void running.then(forget, forget);

    return running;
  }

  private changesOf(generation: number): Promise<unknown>[] {
    return [...this.runningChanges]
      .filter(([, changedIn]) => changedIn === generation)
      .map(([running]) => running);
  }
}
