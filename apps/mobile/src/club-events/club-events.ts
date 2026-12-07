import type { components } from '@libro/contracts';
import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { mapOutcome } from '../data/map-outcome';
import { offsetPage, type Page } from '../data/paging';

export type ClubEvent = components['schemas']['ClubEvent'];
export type ClubEventAttendee = components['schemas']['ClubEventAttendee'];
export type EventPeriod = 'upcoming' | 'past';
export type AttendanceStatus = components['schemas']['ClubEventAttendance']['status'];

export const EVENTS_PAGE_SIZE = 20;
export const ATTENDEES_PAGE_SIZE = 30;

export interface ClubEvents {
  list(
    when: EventPeriod,
    offset: number | undefined,
    limit?: number,
  ): Promise<Outcome<Page<ClubEvent, number>>>;
  find(eventId: string): Promise<Outcome<ClubEvent>>;
  respond(eventId: string, status: AttendanceStatus): Promise<Outcome<void>>;
  withdraw(eventId: string): Promise<Outcome<void>>;
  attendees(
    eventId: string,
    status: AttendanceStatus,
    offset: number | undefined,
  ): Promise<Outcome<Page<ClubEventAttendee, number>>>;
}

export class HttpClubEvents implements ClubEvents {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async list(
    when: EventPeriod,
    offset: number | undefined,
    limit = EVENTS_PAGE_SIZE,
  ): Promise<Outcome<Page<ClubEvent, number>>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/club-events', {
        params: { query: { when, limit, offset: offset ?? 0 } },
      }),
    );

    return mapOutcome(outcome, offsetPage);
  }

  find(eventId: string): Promise<Outcome<ClubEvent>> {
    return settle(() =>
      this.client.GET('/v1/club-events/{eventId}', { params: { path: { eventId } } }),
    );
  }

  respond(eventId: string, status: AttendanceStatus): Promise<Outcome<void>> {
    return settle(() =>
      this.client.PUT('/v1/club-events/{eventId}/attendance', {
        params: { path: { eventId } },
        body: { status },
      }),
    );
  }

  withdraw(eventId: string): Promise<Outcome<void>> {
    return settle(() =>
      this.client.DELETE('/v1/club-events/{eventId}/attendance', {
        params: { path: { eventId } },
      }),
    );
  }

  async attendees(
    eventId: string,
    status: AttendanceStatus,
    offset: number | undefined,
  ): Promise<Outcome<Page<ClubEventAttendee, number>>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/club-events/{eventId}/attendees', {
        params: {
          path: { eventId },
          query: { status, limit: ATTENDEES_PAGE_SIZE, offset: offset ?? 0 },
        },
      }),
    );

    return mapOutcome(outcome, offsetPage);
  }
}
