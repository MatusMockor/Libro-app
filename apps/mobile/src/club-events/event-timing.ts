import type { ClubEvent } from './club-events';

export type EventState = 'open' | 'cancelled' | 'ended';

export function effectiveEndOf(event: ClubEvent): number {
  return Date.parse(event.endsAt ?? event.startsAt);
}

export function eventStateOf(event: ClubEvent, now: number): EventState {
  if (event.cancelledAt !== null) {
    return 'cancelled';
  }

  if (effectiveEndOf(event) < now) {
    return 'ended';
  }

  return 'open';
}
