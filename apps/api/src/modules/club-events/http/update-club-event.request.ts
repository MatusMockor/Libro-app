import { z } from 'zod';
import type { ClubEventChanges } from '../domain/club-event.js';
import { blankToNull } from '../domain/club-event-text.js';
import { bothOrNeither, toNullableDate } from './club-event-fields.schema.js';
import { clubEventFields, COORDINATES_ERROR } from './create-club-event.request.js';

export const updateClubEventSchema = z
  .object({
    title: clubEventFields.title.optional(),
    description: clubEventFields.description.optional(),
    startsAt: clubEventFields.startsAt.optional(),
    endsAt: clubEventFields.endsAt.optional(),
    placeName: clubEventFields.placeName.optional(),
    placeAddress: clubEventFields.placeAddress.optional(),
    latitude: clubEventFields.latitude.optional(),
    longitude: clubEventFields.longitude.optional(),
    workId: clubEventFields.workId.optional(),
    photoId: clubEventFields.photoId.optional(),
    capacity: clubEventFields.capacity.optional(),
  })
  .refine(({ latitude, longitude }) => bothOrNeither(latitude, longitude), COORDINATES_ERROR)
  .meta({
    id: 'UpdateClubEvent',
    description:
      'Only the fields present change; null clears a nullable field. latitude and longitude change together; endsAt must stay after startsAt',
  });

export type UpdateClubEventRequest = z.infer<typeof updateClubEventSchema>;

function mapPresent<TValue, TResult>(
  value: TValue | undefined,
  map: (present: TValue) => TResult,
): TResult | undefined {
  return value === undefined ? undefined : map(value);
}

export function toClubEventChanges(body: UpdateClubEventRequest): ClubEventChanges {
  return {
    title: body.title,
    description: mapPresent(body.description, blankToNull),
    startsAt: mapPresent(body.startsAt, (time) => new Date(time)),
    endsAt: mapPresent(body.endsAt, toNullableDate),
    placeName: body.placeName,
    placeAddress: mapPresent(body.placeAddress, blankToNull),
    latitude: body.latitude,
    longitude: body.longitude,
    workId: body.workId,
    photoMediaId: body.photoId,
    capacity: body.capacity,
  };
}
