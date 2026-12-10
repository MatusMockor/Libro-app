import type { ClubEventTime, OffsetPageQuery } from '../domain/club-event-page.js';
import type { NewClubEvent, OwnedClubEventChanges, StoredClubEvent } from '../domain/club-event.js';

export const CLUB_EVENT_REPOSITORY = Symbol('CLUB_EVENT_REPOSITORY');

export type ClubEventUpdateOutcome = 'updated' | 'not_found' | 'cancelled' | 'invalid_period';

export type ClubEventCancelOutcome = 'cancelled' | 'already_cancelled' | 'not_found';

export interface ClubEventRepository {
  referencedMediaIds(mediaIds: readonly string[]): Promise<string[]>;
  create(event: NewClubEvent): Promise<string>;
  update(eventId: string, changes: OwnedClubEventChanges): Promise<ClubEventUpdateOutcome>;
  cancel(eventId: string): Promise<ClubEventCancelOutcome>;
  find(viewerId: string, eventId: string): Promise<StoredClubEvent | undefined>;
  list(viewerId: string, when: ClubEventTime, page: OffsetPageQuery): Promise<StoredClubEvent[]>;
  exists(eventId: string): Promise<boolean>;
  deleteAllOf(userId: string): Promise<void>;
}
