import type { components } from '@libro/contracts';
import type { ApiClient } from '../api';
import { settle, succeeded, type Outcome } from '../auth/outcome';
import { mapOutcome } from '../data/map-outcome';
import { offsetPage, type Page } from '../data/paging';

export type LiveSession = components['schemas']['LiveReadingSession'];
export type ReadingGroup = components['schemas']['ReadingGroup'];
export type ReadingGroupMember = components['schemas']['ReadingGroupMember'];
export type OwnReadingSession = components['schemas']['ReadingSession'];

export const LIVE_PAGE_SIZE = 10;

const NO_OPEN_SESSION = 'reading_session_not_found';

export interface LiveReading {
  live(offset: number | undefined): Promise<Outcome<Page<LiveSession, number>>>;
  group(sessionId: string): Promise<Outcome<ReadingGroup>>;
  current(): Promise<Outcome<OwnReadingSession | undefined>>;
  join(sessionId: string): Promise<Outcome<OwnReadingSession>>;
  leave(sessionId: string): Promise<Outcome<OwnReadingSession>>;
}

export class HttpLiveReading implements LiveReading {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async live(offset: number | undefined): Promise<Outcome<Page<LiveSession, number>>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/reading-sessions/live', {
        params: { query: { limit: LIVE_PAGE_SIZE, offset: offset ?? 0 } },
      }),
    );

    return mapOutcome(outcome, offsetPage);
  }

  group(sessionId: string): Promise<Outcome<ReadingGroup>> {
    return settle(() =>
      this.client.GET('/v1/reading-sessions/{sessionId}/group', {
        params: { path: { sessionId } },
      }),
    );
  }

  async current(): Promise<Outcome<OwnReadingSession | undefined>> {
    const outcome = await settle(() => this.client.GET('/v1/reading-sessions/current'));
    if (!outcome.ok && outcome.problem.code === NO_OPEN_SESSION) {
      return succeeded(undefined);
    }

    return outcome;
  }

  join(sessionId: string): Promise<Outcome<OwnReadingSession>> {
    return settle(() =>
      this.client.POST('/v1/reading-sessions/{sessionId}/join', {
        params: { path: { sessionId } },
      }),
    );
  }

  leave(sessionId: string): Promise<Outcome<OwnReadingSession>> {
    return settle(() =>
      this.client.POST('/v1/reading-sessions/{sessionId}/leave', {
        params: { path: { sessionId } },
      }),
    );
  }
}
