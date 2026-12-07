import type { ClubEvent } from './club-events';

export type EventState = 'open' | 'cancelled' | 'ended';

export function eventStateOf(event: ClubEvent, now: number): EventState {
  if (event.cancelledAt !== null) {
    return 'cancelled';
  }

  const end = Date.parse(event.endsAt ?? event.startsAt);
  if (end < now) {
    return 'ended';
  }

  return 'open';
}
