import type { WorkSummary } from '../../books/index.js';
import type { MediaPhoto } from '../../media/index.js';
import type { ProfileSummary } from '../../profiles/index.js';
import type { AttendanceStatus } from './attendance.js';

export const TITLE_MAX_LENGTH = 120;

export const DESCRIPTION_MAX_LENGTH = 2000;

export const PLACE_NAME_MAX_LENGTH = 100;

export const PLACE_ADDRESS_MAX_LENGTH = 200;

export const MAX_CAPACITY = 10000;

export const ATTENDEES_PREVIEW_SIZE = 5;

export interface ClubEventDetails {
  readonly title: string;
  readonly description: string | null;
  readonly startsAt: Date;
  readonly endsAt: Date | null;
  readonly placeName: string;
  readonly placeAddress: string | null;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly workId: string | null;
  readonly photoMediaId: string | null;
  readonly capacity: number | null;
}

export interface OwnedClubEventDetails extends ClubEventDetails {
  readonly photoOwnerId: string | null;
}

export interface NewClubEvent extends OwnedClubEventDetails {
  readonly createdBy: string;
}

export interface StoredClubEvent extends ClubEventDetails {
  readonly id: string;
  readonly cancelledAt: Date | null;
  readonly goingCount: number;
  readonly maybeCount: number;
  readonly myAttendance: AttendanceStatus | null;
}

export interface ClubEvent extends Omit<StoredClubEvent, 'workId' | 'photoMediaId'> {
  readonly book: WorkSummary | null;
  readonly photo: MediaPhoto | null;
  readonly attendeesPreview: readonly ProfileSummary[];
}

export type ClubEventChanges = {
  readonly [Field in keyof ClubEventDetails]?: ClubEventDetails[Field] | undefined;
};

export type OwnedClubEventChanges = ClubEventChanges & {
  readonly photoOwnerId?: string | null | undefined;
};

export function withPhotoOwner(
  managerId: string,
  details: ClubEventDetails,
): OwnedClubEventDetails {
  return { ...details, photoOwnerId: details.photoMediaId === null ? null : managerId };
}

export function changesWithPhotoOwner(
  managerId: string,
  changes: ClubEventChanges,
): OwnedClubEventChanges {
  if (changes.photoMediaId === undefined) {
    return changes;
  }

  return { ...changes, photoOwnerId: changes.photoMediaId === null ? null : managerId };
}

export function withChanges(
  current: OwnedClubEventDetails,
  changes: OwnedClubEventChanges,
): OwnedClubEventDetails {
  const defined = Object.entries(changes).filter(([, value]) => value !== undefined);

  return { ...current, ...(Object.fromEntries(defined) as Partial<OwnedClubEventDetails>) };
}

export function hasValidPeriod({ startsAt, endsAt }: ClubEventDetails): boolean {
  return endsAt === null || endsAt.getTime() > startsAt.getTime();
}
