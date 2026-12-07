import { z } from 'zod';
import { mediaPhotoFields, toMediaPhotoResponse } from '../../media/index.js';
import { profileSummarySchema, toProfileSummaryResponse } from '../../profiles/index.js';
import { ATTENDANCE_STATUSES } from '../domain/attendance.js';
import type { OffsetPage } from '../domain/club-event-page.js';
import type { ClubEvent } from '../domain/club-event.js';

const bookSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    authors: z.array(z.object({ id: z.uuid(), name: z.string() })),
  })
  .meta({ id: 'ClubEventBook' });

const photoSchema = z.object(mediaPhotoFields('club event')).meta({ id: 'ClubEventPhoto' });

export const clubEventSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    description: z.string().nullable(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime().nullable(),
    placeName: z.string(),
    placeAddress: z.string().nullable(),
    latitude: z.number().nullable(),
    longitude: z.number().nullable(),
    book: bookSchema.nullable().meta({
      description: 'The book of the meetup; null without one or when it left the catalogue',
    }),
    photo: photoSchema
      .nullable()
      .meta({ description: 'Null without a photo or once the photo was deleted' }),
    capacity: z.int().nullable().meta({ description: 'Most readers going; null means unlimited' }),
    cancelledAt: z.iso
      .datetime()
      .nullable()
      .meta({ description: 'When the event was cancelled; null while it takes place' }),
    goingCount: z.int(),
    maybeCount: z.int(),
    myAttendance: z
      .enum(ATTENDANCE_STATUSES)
      .nullable()
      .meta({ description: 'Your answer; null when you did not answer' }),
    attendeesPreview: z.array(profileSummarySchema).meta({
      description: 'Up to 5 readers going, the ones you follow first, then the most recent answers',
    }),
  })
  .meta({ id: 'ClubEvent' });

export const clubEventPageSchema = z
  .object({
    items: z.array(clubEventSchema),
    nextOffset: z
      .int()
      .nullable()
      .meta({ description: 'Offset of the next page, null on the last' }),
  })
  .meta({ id: 'ClubEventPage' });

export type ClubEventResponse = z.infer<typeof clubEventSchema>;

export type ClubEventPageResponse = z.infer<typeof clubEventPageSchema>;

export function toClubEventResponse(event: ClubEvent): ClubEventResponse {
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt?.toISOString() ?? null,
    placeName: event.placeName,
    placeAddress: event.placeAddress,
    latitude: event.latitude,
    longitude: event.longitude,
    book: event.book && {
      id: event.book.id,
      title: event.book.title,
      authors: event.book.authors.map(({ id, name }) => ({ id, name })),
    },
    photo: event.photo && toMediaPhotoResponse(event.photo),
    capacity: event.capacity,
    cancelledAt: event.cancelledAt?.toISOString() ?? null,
    goingCount: event.goingCount,
    maybeCount: event.maybeCount,
    myAttendance: event.myAttendance,
    attendeesPreview: event.attendeesPreview.map(toProfileSummaryResponse),
  };
}

export function toClubEventPageResponse({
  items,
  nextOffset,
}: OffsetPage<ClubEvent>): ClubEventPageResponse {
  return { items: items.map(toClubEventResponse), nextOffset };
}
