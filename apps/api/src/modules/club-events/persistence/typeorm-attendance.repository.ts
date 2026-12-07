import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DEADLOCK_RETRY_ATTEMPTS, retryOnDeadlock } from '../../../database/deadlock.js';
import type {
  AttendanceRepository,
  AttendeeListQuery,
} from '../application/attendance-repository.js';
import {
  decideAttendance,
  type AttendanceOutcome,
  type AttendanceState,
  type AttendanceStatus,
} from '../domain/attendance.js';
import type { AttendeePreview, AttendeePreviewQuery, StoredAttendee } from '../domain/attendee.js';
import { AttendanceEntity } from './attendance.entity.js';

const LOCK_EVENT = `
  SELECT id FROM club_events.events WHERE id = $1 FOR NO KEY UPDATE
`;

const SELECT_ATTENDANCE_STATE = `
  SELECT event.cancelled_at IS NOT NULL AS cancelled,
         coalesce(event.ends_at, event.starts_at) < clock_timestamp() AS ended,
         event.capacity,
         (
           SELECT count(*)::int FROM club_events.attendances AS attendance
           WHERE attendance.event_id = event.id AND attendance.status = 'going'
         ) AS "goingCount",
         (
           SELECT attendance.status FROM club_events.attendances AS attendance
           WHERE attendance.event_id = event.id AND attendance.user_id = $2
         ) AS "currentStatus"
  FROM club_events.events AS event
  WHERE event.id = $1
`;

const UPSERT_ATTENDANCE = `
  INSERT INTO club_events.attendances (event_id, user_id, status, created_at, updated_at)
  SELECT $1, $2, $3, clock.now, clock.now
  FROM (SELECT clock_timestamp() AS now) AS clock
  ON CONFLICT (event_id, user_id) DO UPDATE
  SET status = EXCLUDED.status, updated_at = EXCLUDED.updated_at
`;

const DELETE_ATTENDANCE = `
  DELETE FROM club_events.attendances WHERE event_id = $1 AND user_id = $2
`;

const SELECT_PREVIEWS = `
  SELECT event.id AS "eventId", preview.user_id AS "userId"
  FROM unnest($1::uuid[]) AS event (id)
  CROSS JOIN LATERAL (
    SELECT candidate.user_id, candidate.updated_at, candidate.followed
    FROM (
      (
        SELECT attendance.user_id, attendance.updated_at, true AS followed
        FROM unnest($2::uuid[]) AS followee (id)
        JOIN club_events.attendances AS attendance
          ON attendance.event_id = event.id AND attendance.user_id = followee.id
        WHERE attendance.status = 'going'
          AND attendance.user_id <> ALL ($3::uuid[])
        ORDER BY attendance.updated_at DESC, attendance.user_id DESC
        LIMIT $4
      )
      UNION ALL
      (
        SELECT attendance.user_id, attendance.updated_at, false
        FROM club_events.attendances AS attendance
        WHERE attendance.event_id = event.id
          AND attendance.status = 'going'
          AND attendance.user_id <> ALL ($3::uuid[])
          AND attendance.user_id <> ALL ($2::uuid[])
        ORDER BY attendance.updated_at DESC, attendance.user_id DESC
        LIMIT $4
      )
    ) AS candidate
    ORDER BY candidate.followed DESC, candidate.updated_at DESC, candidate.user_id DESC
    LIMIT $4
  ) AS preview
  ORDER BY event.id, preview.followed DESC, preview.updated_at DESC, preview.user_id DESC
`;

const SELECT_ATTENDEES = `
  SELECT user_id AS "userId", status, updated_at AS "respondedAt"
  FROM club_events.attendances
  WHERE event_id = $1 AND status = $2 AND user_id <> ALL ($3::uuid[])
  ORDER BY updated_at DESC, user_id DESC
  LIMIT $4 OFFSET $5
`;

@Injectable()
export class TypeOrmAttendanceRepository implements AttendanceRepository {
  constructor(
    @InjectRepository(AttendanceEntity)
    private readonly attendances: Repository<AttendanceEntity>,
  ) {}

  respond(
    eventId: string,
    userId: string,
    status: AttendanceStatus,
  ): Promise<AttendanceOutcome | 'not_found'> {
    return retryOnDeadlock(DEADLOCK_RETRY_ATTEMPTS, () =>
      this.attendances.manager.transaction(async (manager) => {
        const locked = await manager.query<unknown[]>(LOCK_EVENT, [eventId]);
        if (locked.length === 0) {
          return 'not_found';
        }

        const [state] = await manager.query<[AttendanceState]>(SELECT_ATTENDANCE_STATE, [
          eventId,
          userId,
        ]);
        const outcome = decideAttendance(state, status);
        if (outcome !== 'accepted') {
          return outcome;
        }

        await manager.query(UPSERT_ATTENDANCE, [eventId, userId, status]);

        return outcome;
      }),
    );
  }

  async withdraw(eventId: string, userId: string): Promise<void> {
    await retryOnDeadlock(DEADLOCK_RETRY_ATTEMPTS, () =>
      this.attendances.query(DELETE_ATTENDANCE, [eventId, userId]),
    );
  }

  previews({
    eventIds,
    followeeIds,
    hiddenUserIds,
    size,
  }: AttendeePreviewQuery): Promise<AttendeePreview[]> {
    return this.attendances.query<AttendeePreview[]>(SELECT_PREVIEWS, [
      eventIds,
      followeeIds,
      hiddenUserIds,
      size,
    ]);
  }

  list({
    eventId,
    status,
    hiddenUserIds,
    limit,
    offset,
  }: AttendeeListQuery): Promise<StoredAttendee[]> {
    return this.attendances.query<StoredAttendee[]>(SELECT_ATTENDEES, [
      eventId,
      status,
      hiddenUserIds,
      limit,
      offset,
    ]);
  }
}
