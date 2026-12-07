import { z } from 'zod';
import { profileSummarySchema, toProfileSummaryResponse } from '../../profiles/index.js';
import { ATTENDANCE_STATUSES } from '../domain/attendance.js';
import type { Attendee } from '../domain/attendee.js';
import type { OffsetPage } from '../domain/club-event-page.js';

export const attendeeSchema = z
  .object({
    userId: z.uuid(),
    user: profileSummarySchema
      .nullable()
      .meta({ description: 'The profile of the reader; null when the reader has no profile' }),
    status: z.enum(ATTENDANCE_STATUSES),
    respondedAt: z.iso.datetime().meta({ description: 'When the reader last changed the answer' }),
  })
  .meta({ id: 'ClubEventAttendee' });

export const attendeePageSchema = z
  .object({
    items: z.array(attendeeSchema),
    nextOffset: z
      .int()
      .nullable()
      .meta({ description: 'Offset of the next page, null on the last' }),
  })
  .meta({ id: 'ClubEventAttendeePage' });

export type AttendeePageResponse = z.infer<typeof attendeePageSchema>;

export function toAttendeePageResponse({
  items,
  nextOffset,
}: OffsetPage<Attendee>): AttendeePageResponse {
  return {
    items: items.map(({ userId, user, status, respondedAt }) => ({
      userId,
      user: user && toProfileSummaryResponse(user),
      status,
      respondedAt: respondedAt.toISOString(),
    })),
    nextOffset,
  };
}
