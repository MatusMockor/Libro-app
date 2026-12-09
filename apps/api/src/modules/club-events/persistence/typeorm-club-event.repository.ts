import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { DEADLOCK_RETRY_ATTEMPTS, retryOnDeadlock } from '../../../database/deadlock.js';
import type {
  ClubEventCancelOutcome,
  ClubEventRepository,
  ClubEventUpdateOutcome,
} from '../application/club-event-repository.js';
import type { ClubEventTime, OffsetPageQuery } from '../domain/club-event-page.js';
import {
  hasValidPeriod,
  withChanges,
  type NewClubEvent,
  type OwnedClubEventChanges,
  type OwnedClubEventDetails,
  type StoredClubEvent,
} from '../domain/club-event.js';
import { ClubEventEntity } from './club-event.entity.js';

interface LockedClubEvent extends OwnedClubEventDetails {
  readonly cancelledAt: Date | null;
}

const DETAIL_COLUMNS = `
  event.title,
  event.description,
  event.starts_at AS "startsAt",
  event.ends_at AS "endsAt",
  event.place_name AS "placeName",
  event.place_address AS "placeAddress",
  event.latitude,
  event.longitude,
  event.work_id AS "workId",
  event.photo_media_id AS "photoMediaId",
  event.capacity,
  event.cancelled_at AS "cancelledAt"
`;

function attendanceCount(status: string): string {
  return `(
    SELECT count(*)::int FROM club_events.attendances AS attendance
    WHERE attendance.event_id = event.id AND attendance.status = '${status}'
  )`;
}

const SELECT_EVENTS = `
  SELECT event.id,
         ${DETAIL_COLUMNS},
         ${attendanceCount('going')} AS "goingCount",
         ${attendanceCount('maybe')} AS "maybeCount",
         (
           SELECT attendance.status FROM club_events.attendances AS attendance
           WHERE attendance.event_id = event.id AND attendance.user_id = $1
         ) AS "myAttendance"
  FROM club_events.events AS event
`;

const EFFECTIVE_END = 'coalesce(event.ends_at, event.starts_at)';

const SELECT_EVENT = `${SELECT_EVENTS}
  WHERE event.id = $2
`;

const SELECT_PAGES: Record<ClubEventTime, string> = {
  upcoming: `${SELECT_EVENTS}
    WHERE ${EFFECTIVE_END} >= now()
    ORDER BY event.starts_at, event.id
    LIMIT $2 OFFSET $3
  `,
  past: `${SELECT_EVENTS}
    WHERE ${EFFECTIVE_END} < now()
    ORDER BY ${EFFECTIVE_END} DESC, event.id DESC
    LIMIT $2 OFFSET $3
  `,
};

const INSERT_EVENT = `
  INSERT INTO club_events.events
    (created_by, title, description, starts_at, ends_at, place_name, place_address, latitude,
     longitude, work_id, photo_media_id, photo_owner_id, capacity, created_at, updated_at)
  SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, clock.now, clock.now
  FROM (SELECT clock_timestamp() AS now) AS clock
  RETURNING id
`;

const LOCK_EVENT = `
  SELECT ${DETAIL_COLUMNS}, event.photo_owner_id AS "photoOwnerId"
  FROM club_events.events AS event
  WHERE event.id = $1
  FOR NO KEY UPDATE
`;

const UPDATE_EVENT = `
  UPDATE club_events.events
  SET title = $2, description = $3, starts_at = $4, ends_at = $5, place_name = $6,
      place_address = $7, latitude = $8, longitude = $9, work_id = $10, photo_media_id = $11,
      photo_owner_id = $12, capacity = $13, updated_at = clock_timestamp()
  WHERE id = $1
`;

const CANCEL_EVENT = `
  UPDATE club_events.events
  SET cancelled_at = clock.now, updated_at = clock.now
  FROM (SELECT clock_timestamp() AS now) AS clock
  WHERE id = $1 AND cancelled_at IS NULL
  RETURNING id
`;

const EVENT_EXISTS = `
  SELECT EXISTS (SELECT 1 FROM club_events.events WHERE id = $1) AS exists
`;

const DELETE_ATTENDANCES_OF_USER = `
  DELETE FROM club_events.attendances WHERE user_id = $1
`;

const DELETE_EVENTS_OF_USER = `
  DELETE FROM club_events.events WHERE created_by = $1
`;

const CLEAR_PHOTOS_OF_USER = `
  UPDATE club_events.events
  SET photo_media_id = NULL, photo_owner_id = NULL, updated_at = clock_timestamp()
  WHERE photo_owner_id = $1
`;

@Injectable()
export class TypeOrmClubEventRepository implements ClubEventRepository {
  constructor(
    @InjectRepository(ClubEventEntity) private readonly events: Repository<ClubEventEntity>,
  ) {}

  async referencedMediaIds(mediaIds: readonly string[]): Promise<string[]> {
    const rows = await this.events.find({
      select: { photoMediaId: true },
      where: { photoMediaId: In([...mediaIds]) },
    });

    return [
      ...new Set(rows.flatMap(({ photoMediaId }) => (photoMediaId === null ? [] : [photoMediaId]))),
    ];
  }

  async create({ createdBy, ...details }: NewClubEvent): Promise<string> {
    const [{ id }] = await this.events.query<[{ id: string }]>(INSERT_EVENT, [
      createdBy,
      ...detailParameters(details),
    ]);

    return id;
  }

  update(eventId: string, changes: OwnedClubEventChanges): Promise<ClubEventUpdateOutcome> {
    return this.events.manager.transaction(async (manager) => {
      const [current] = await manager.query<LockedClubEvent[]>(LOCK_EVENT, [eventId]);
      if (!current) {
        return 'not_found';
      }

      if (current.cancelledAt !== null) {
        return 'cancelled';
      }

      const next = withChanges(current, changes);
      if (!hasValidPeriod(next)) {
        return 'invalid_period';
      }

      await manager.query(UPDATE_EVENT, [eventId, ...detailParameters(next)]);

      return 'updated';
    });
  }

  async cancel(eventId: string): Promise<ClubEventCancelOutcome> {
    const [cancelled] = await this.events.query<[unknown[], number]>(CANCEL_EVENT, [eventId]);
    if (cancelled.length > 0) {
      return 'cancelled';
    }

    return (await this.exists(eventId)) ? 'already_cancelled' : 'not_found';
  }

  async find(viewerId: string, eventId: string): Promise<StoredClubEvent | undefined> {
    const [event] = await this.events.query<StoredClubEvent[]>(SELECT_EVENT, [viewerId, eventId]);

    return event;
  }

  list(
    viewerId: string,
    when: ClubEventTime,
    { limit, offset }: OffsetPageQuery,
  ): Promise<StoredClubEvent[]> {
    return this.events.query<StoredClubEvent[]>(SELECT_PAGES[when], [viewerId, limit, offset]);
  }

  async exists(eventId: string): Promise<boolean> {
    const [row] = await this.events.query<[{ exists: boolean }]>(EVENT_EXISTS, [eventId]);

    return row.exists;
  }

  async deleteAllOf(userId: string): Promise<void> {
    await retryOnDeadlock(DEADLOCK_RETRY_ATTEMPTS, () =>
      this.events.manager.transaction(async (manager) => {
        await manager.query(DELETE_ATTENDANCES_OF_USER, [userId]);
        await manager.query(DELETE_EVENTS_OF_USER, [userId]);
        await manager.query(CLEAR_PHOTOS_OF_USER, [userId]);
      }),
    );
  }
}

function detailParameters(details: OwnedClubEventDetails): unknown[] {
  return [
    details.title,
    details.description,
    details.startsAt,
    details.endsAt,
    details.placeName,
    details.placeAddress,
    details.latitude,
    details.longitude,
    details.workId,
    details.photoMediaId,
    details.photoOwnerId,
    details.capacity,
  ];
}
