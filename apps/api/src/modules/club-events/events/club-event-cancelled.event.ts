import { defineDomainEvent, type DomainEventOf } from '../../../events/domain-event.js';

export interface ClubEventCancelledPayload {
  readonly eventId: string;
}

export const ClubEventCancelled = defineDomainEvent<ClubEventCancelledPayload>(
  'ClubEventCancelled',
  1,
);
export type ClubEventCancelled = DomainEventOf<typeof ClubEventCancelled>;
