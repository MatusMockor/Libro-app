import { z } from 'zod';
import {
  DESCRIPTION_MAX_LENGTH,
  MAX_CAPACITY,
  PLACE_ADDRESS_MAX_LENGTH,
  PLACE_NAME_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  type ClubEventDetails,
} from '../domain/club-event.js';
import { blankToNull } from '../domain/club-event-text.js';
import {
  bothOrNeither,
  clubEventTextSchema,
  futureTimeSchema,
  latitudeSchema,
  longitudeSchema,
  timeSchema,
  toNullableDate,
  uuidSchema,
} from './club-event-fields.schema.js';

export const clubEventFields = {
  title: clubEventTextSchema(
    1,
    TITLE_MAX_LENGTH,
    `1 to ${String(TITLE_MAX_LENGTH)} characters (Unicode code points) after trimming`,
  ),
  description: clubEventTextSchema(
    0,
    DESCRIPTION_MAX_LENGTH,
    `At most ${String(DESCRIPTION_MAX_LENGTH)} characters (Unicode code points) after trimming; blank or null means no description`,
  ).nullable(),
  startsAt: futureTimeSchema,
  endsAt: timeSchema.nullable().meta({ description: 'After startsAt; null means no end time' }),
  placeName: clubEventTextSchema(
    1,
    PLACE_NAME_MAX_LENGTH,
    `1 to ${String(PLACE_NAME_MAX_LENGTH)} characters (Unicode code points) after trimming`,
  ),
  placeAddress: clubEventTextSchema(
    0,
    PLACE_ADDRESS_MAX_LENGTH,
    `At most ${String(PLACE_ADDRESS_MAX_LENGTH)} characters (Unicode code points) after trimming; blank or null means no address`,
  ).nullable(),
  latitude: latitudeSchema.nullable().meta({ description: 'Sent together with longitude' }),
  longitude: longitudeSchema.nullable().meta({ description: 'Sent together with latitude' }),
  workId: uuidSchema
    .nullable()
    .meta({ description: 'The book (work) the meetup is about; null means no book' }),
  photoId: uuidSchema.nullable().meta({
    description: 'One of your own uploaded photos (POST /v1/media); null means no photo',
  }),
  capacity: z
    .int()
    .min(1)
    .max(MAX_CAPACITY)
    .nullable()
    .meta({ description: 'Most readers going; null means unlimited' }),
};

export const COORDINATES_ERROR = {
  error: 'Send latitude and longitude together',
  path: ['latitude'],
};

export const createClubEventSchema = z
  .object({
    title: clubEventFields.title,
    description: clubEventFields.description.optional(),
    startsAt: clubEventFields.startsAt,
    endsAt: clubEventFields.endsAt.optional(),
    placeName: clubEventFields.placeName,
    placeAddress: clubEventFields.placeAddress.optional(),
    latitude: clubEventFields.latitude.optional(),
    longitude: clubEventFields.longitude.optional(),
    workId: clubEventFields.workId.optional(),
    photoId: clubEventFields.photoId.optional(),
    capacity: clubEventFields.capacity.optional(),
  })
  .refine(({ startsAt, endsAt }) => !endsAt || Date.parse(endsAt) > Date.parse(startsAt), {
    error: 'Must be after startsAt',
    path: ['endsAt'],
  })
  .refine(
    ({ latitude, longitude }) => bothOrNeither(latitude ?? null, longitude ?? null),
    COORDINATES_ERROR,
  )
  .meta({ id: 'CreateClubEvent' });

export type CreateClubEventRequest = z.infer<typeof createClubEventSchema>;

export function toClubEventDetails(body: CreateClubEventRequest): ClubEventDetails {
  return {
    title: body.title,
    description: blankToNull(body.description),
    startsAt: new Date(body.startsAt),
    endsAt: toNullableDate(body.endsAt),
    placeName: body.placeName,
    placeAddress: blankToNull(body.placeAddress),
    latitude: body.latitude ?? null,
    longitude: body.longitude ?? null,
    workId: body.workId ?? null,
    photoMediaId: body.photoId ?? null,
    capacity: body.capacity ?? null,
  };
}
