import type { ApiClient } from '../api';
import { settle, succeeded, type Outcome } from '../auth/outcome';
import type { Checkpoint, MarkedPart, PartToMark, ReadingSession } from './reading-types';

export const READING_SESSION_NOT_FOUND = 'reading_session_not_found';
export const READING_SESSION_ALREADY_OPEN = 'reading_session_already_open';

export type SessionTransition = 'pause' | 'resume' | 'end';

export interface ReadingSessions {
  current(): Promise<Outcome<ReadingSession | undefined>>;
  start(workId: string): Promise<Outcome<ReadingSession>>;
  get(sessionId: string): Promise<Outcome<ReadingSession>>;
  transition(sessionId: string, transition: SessionTransition): Promise<Outcome<ReadingSession>>;
  recordPage(sessionId: string, page: number): Promise<Outcome<Checkpoint>>;
  markPart(sessionId: string, part: PartToMark): Promise<Outcome<MarkedPart>>;
}

export class HttpReadingSessions implements ReadingSessions {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async current(): Promise<Outcome<ReadingSession | undefined>> {
    const outcome = await settle(() => this.client.GET('/v1/reading-sessions/current'));
    if (!outcome.ok && outcome.problem.code === READING_SESSION_NOT_FOUND) {
      return succeeded(undefined);
    }

    return outcome;
  }

  start(workId: string): Promise<Outcome<ReadingSession>> {
    return settle(() => this.client.POST('/v1/reading-sessions', { body: { workId } }));
  }

  get(sessionId: string): Promise<Outcome<ReadingSession>> {
    return settle(() =>
      this.client.GET('/v1/reading-sessions/{sessionId}', { params: { path: { sessionId } } }),
    );
  }

  transition(sessionId: string, transition: SessionTransition): Promise<Outcome<ReadingSession>> {
    return TRANSITIONS[transition](this.client, sessionId);
  }

  recordPage(sessionId: string, page: number): Promise<Outcome<Checkpoint>> {
    return settle(() =>
      this.client.POST('/v1/reading-sessions/{sessionId}/checkpoints', {
        params: { path: { sessionId } },
        body: { page },
      }),
    );
  }

  markPart(sessionId: string, part: PartToMark): Promise<Outcome<MarkedPart>> {
    return settle(() =>
      this.client.POST('/v1/reading-sessions/{sessionId}/marked-parts', {
        params: { path: { sessionId } },
        body: part,
      }),
    );
  }
}

type Transition = (client: ApiClient, sessionId: string) => Promise<Outcome<ReadingSession>>;

const TRANSITIONS: Readonly<Record<SessionTransition, Transition>> = {
  pause: (client, sessionId) =>
    settle(() =>
      client.POST('/v1/reading-sessions/{sessionId}/pause', { params: { path: { sessionId } } }),
    ),
  resume: (client, sessionId) =>
    settle(() =>
      client.POST('/v1/reading-sessions/{sessionId}/resume', { params: { path: { sessionId } } }),
    ),
  end: (client, sessionId) =>
    settle(() =>
      client.POST('/v1/reading-sessions/{sessionId}/end', { params: { path: { sessionId } } }),
    ),
};
