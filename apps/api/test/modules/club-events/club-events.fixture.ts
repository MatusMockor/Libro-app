import type { Agent, Test } from 'supertest';
import type { DataSource } from 'typeorm';
import type { SeederFactoryManager } from 'typeorm-extension';
import { expect } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import type { AttendanceFactoryMeta } from '../../../src/modules/club-events/factories/attendance.factory.js';
import type { ClubEventFactoryMeta } from '../../../src/modules/club-events/factories/club-event.factory.js';
import type { AttendeePageResponse } from '../../../src/modules/club-events/http/attendee.response.js';
import type {
  ClubEventPageResponse,
  ClubEventResponse,
} from '../../../src/modules/club-events/http/club-event.response.js';
import { AttendanceEntity } from '../../../src/modules/club-events/persistence/attendance.entity.js';
import { ClubEventEntity } from '../../../src/modules/club-events/persistence/club-event.entity.js';
import type { ProfileFactoryMeta } from '../../../src/modules/profiles/factories/profile.factory.js';
import { ProfileEntity } from '../../../src/modules/profiles/persistence/profile.entity.js';
import { integrationTest } from '../../support/integration-test.js';
import { ProbeClubEventsSubscriberModule } from '../../support/probe-events/club-events/probe-club-events-subscriber.module.js';
import { ProbeEventRecorder } from '../../support/probe-events/subscriber/probe-event-recorder.js';
import type { SignIn } from '../../support/sign-in.js';

export const CLUB_EVENTS_ROUTE = '/v1/club-events';

export const clubEventRoute = (eventId: string): string => `${CLUB_EVENTS_ROUTE}/${eventId}`;

export const attendanceRoute = (eventId: string): string => `${clubEventRoute(eventId)}/attendance`;

export const attendeesRoute = (eventId: string): string => `${clubEventRoute(eventId)}/attendees`;

const DAY_MS = 86_400_000;

export interface Member {
  readonly id: string;
  readonly authorization: string;
  get(path: string): Test;
  post(path: string, body?: object): Test;
  patch(path: string, body: object): Test;
  put(path: string, body?: object): Test;
  delete(path: string): Test;
  create(body?: object): Promise<ClubEventResponse>;
  event(eventId: string): Promise<ClubEventResponse>;
  page(query?: string): Promise<ClubEventPageResponse>;
  attend(eventId: string, status?: 'going' | 'maybe'): Promise<void>;
  attendees(eventId: string, query?: string): Promise<AttendeePageResponse>;
  follows(...members: readonly { readonly id: string }[]): Promise<void>;
  blocks(member: { readonly id: string }): Promise<void>;
}

export type NewMember = (profile?: ProfileFactoryMeta) => Promise<Member>;

export interface StoredClubEventRow {
  readonly id: string;
  readonly createdBy: string;
  readonly title: string;
  readonly description: string | null;
  readonly photoMediaId: string | null;
  readonly photoOwnerId: string | null;
  readonly cancelledAt: Date | null;
}

export interface StoredAttendanceRow {
  readonly eventId: string;
  readonly userId: string;
  readonly status: string;
}

export function codeOf(body: unknown): string | undefined {
  return (body as ProblemDetails).code;
}

export function errorsOf(body: unknown): { path: string; code: string }[] | undefined {
  return (body as ProblemDetails).errors?.map(({ path, code }) => ({ path, code }));
}

export function inDays(days: number): string {
  return new Date(Date.now() + days * DAY_MS).toISOString();
}

export function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * DAY_MS);
}

export function validEvent(overrides: object = {}): object {
  return {
    title: 'Libro Club: Proces',
    startsAt: inDays(7),
    placeName: 'Kaviaren Libro',
    ...overrides,
  };
}

export function idsOf({ items }: { readonly items: readonly { readonly id: string }[] }): string[] {
  return items.map(({ id }) => id);
}

function memberOf(http: Agent, id: string, authorization: string): Member {
  const as = (test: Test) => test.set('Authorization', authorization);
  const member: Member = {
    id,
    authorization,
    get: (path) => as(http.get(path)),
    post: (path, body = {}) => as(http.post(path)).send(body),
    patch: (path, body) => as(http.patch(path)).send(body),
    put: (path, body = {}) => as(http.put(path)).send(body),
    delete: (path) => as(http.delete(path)),
    create: async (body = validEvent()) => {
      const response = await member.post(CLUB_EVENTS_ROUTE, body);
      expect(response.status, `POST ${CLUB_EVENTS_ROUTE}`).toBe(201);

      return response.body as ClubEventResponse;
    },
    event: async (eventId) => {
      const response = await member.get(clubEventRoute(eventId));
      expect(response.status, `GET ${clubEventRoute(eventId)}`).toBe(200);

      return response.body as ClubEventResponse;
    },
    page: async (query = '') => {
      const path = `${CLUB_EVENTS_ROUTE}${query}`;
      const response = await member.get(path);
      expect(response.status, `GET ${path}`).toBe(200);

      return response.body as ClubEventPageResponse;
    },
    attend: async (eventId, status = 'going') => {
      const response = await member.put(attendanceRoute(eventId), { status });
      expect(response.status, `PUT ${attendanceRoute(eventId)}`).toBe(204);
    },
    attendees: async (eventId, query = '') => {
      const path = `${attendeesRoute(eventId)}${query}`;
      const response = await member.get(path);
      expect(response.status, `GET ${path}`).toBe(200);

      return response.body as AttendeePageResponse;
    },
    follows: async (...followees) => {
      for (const followee of followees) {
        const response = await member.put(`/v1/profiles/${followee.id}/follow`);
        expect(response.status, `follow ${followee.id}`).toBe(204);
      }
    },
    blocks: async (blocked) => {
      const response = await member.put(`/v1/profiles/${blocked.id}/block`);
      expect(response.status, `block ${blocked.id}`).toBe(204);
    },
  };

  return member;
}

function newMemberWith(factories: SeederFactoryManager, http: Agent, signIn: SignIn): NewMember {
  return async (profile = {}) => {
    const { id, authorization } = await signIn();
    await factories
      .get<ProfileEntity, ProfileFactoryMeta>(ProfileEntity)
      .setMeta({ ...profile, userId: id })
      .save();

    return memberOf(http, id, authorization);
  };
}

export function arrangeEvent(
  factories: SeederFactoryManager,
  meta: ClubEventFactoryMeta = {},
): Promise<ClubEventEntity> {
  return factories.get<ClubEventEntity, ClubEventFactoryMeta>(ClubEventEntity).setMeta(meta).save();
}

export function arrangeAttendance(
  factories: SeederFactoryManager,
  meta: AttendanceFactoryMeta,
): Promise<AttendanceEntity> {
  return factories
    .get<AttendanceEntity, AttendanceFactoryMeta>(AttendanceEntity)
    .setMeta(meta)
    .save();
}

export function storedEvents(dataSource: DataSource): Promise<StoredClubEventRow[]> {
  return dataSource.query<StoredClubEventRow[]>(
    `SELECT id, created_by AS "createdBy", title, description,
            photo_media_id AS "photoMediaId", photo_owner_id AS "photoOwnerId",
            cancelled_at AS "cancelledAt"
     FROM club_events.events
     ORDER BY created_at, id`,
  );
}

export function storedAttendances(dataSource: DataSource): Promise<StoredAttendanceRow[]> {
  return dataSource.query<StoredAttendanceRow[]>(
    `SELECT event_id AS "eventId", user_id AS "userId", status
     FROM club_events.attendances
     ORDER BY event_id, user_id`,
  );
}

export const test = integrationTest({ imports: [ProbeClubEventsSubscriberModule] })
  .extend('recorder', ({ app }) => {
    const recorder = app.get(ProbeEventRecorder);
    recorder.clear();

    return recorder;
  })
  .extend('newMember', ({ factories, http, signIn }) => newMemberWith(factories, http, signIn))
  .extend('team', ({ newMember }) => newMember({ handle: 'libro.club', official: true }))
  .extend('reader', ({ newMember }) => newMember());
