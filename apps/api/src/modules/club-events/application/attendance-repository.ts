import type { AttendanceOutcome, AttendanceStatus } from '../domain/attendance.js';
import type { AttendeePreview, AttendeePreviewQuery, StoredAttendee } from '../domain/attendee.js';
import type { OffsetPageQuery } from '../domain/club-event-page.js';

export const ATTENDANCE_REPOSITORY = Symbol('ATTENDANCE_REPOSITORY');

export interface AttendeeListQuery extends OffsetPageQuery {
  readonly eventId: string;
  readonly status: AttendanceStatus;
  readonly hiddenUserIds: readonly string[];
}

export interface AttendanceRepository {
  respond(
    eventId: string,
    userId: string,
    status: AttendanceStatus,
  ): Promise<AttendanceOutcome | 'not_found'>;
  withdraw(eventId: string, userId: string): Promise<void>;
  previews(query: AttendeePreviewQuery): Promise<AttendeePreview[]>;
  list(query: AttendeeListQuery): Promise<StoredAttendee[]>;
}
