import type { ProfileSummary } from '../../profiles/index.js';
import type { AttendanceStatus } from './attendance.js';

export interface StoredAttendee {
  readonly userId: string;
  readonly status: AttendanceStatus;
  readonly respondedAt: Date;
}

export interface Attendee extends StoredAttendee {
  readonly user: ProfileSummary | null;
}

export interface AttendeePreview {
  readonly eventId: string;
  readonly userId: string;
}

export interface AttendeePreviewQuery {
  readonly eventIds: readonly string[];
  readonly followeeIds: readonly string[];
  readonly hiddenUserIds: readonly string[];
  readonly size: number;
}
