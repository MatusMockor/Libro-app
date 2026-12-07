import { defineDomainEvent, type DomainEventOf } from '../../../events/domain-event.js';

export interface ClubEventPublishedPayload {
  readonly eventId: string;
}

export const ClubEventPublished = defineDomainEvent<ClubEventPublishedPayload>(
  'ClubEventPublished',
  1,
);
export type ClubEventPublished = DomainEventOf<typeof ClubEventPublished>;
