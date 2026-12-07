import { z } from 'zod';
import { ATTENDANCE_STATUSES } from '../domain/attendance.js';
import {
  CLUB_EVENT_PAGE_DEFAULT_LIMIT,
  CLUB_EVENT_PAGE_MAX_LIMIT,
  CLUB_EVENT_PAGE_MAX_OFFSET,
  CLUB_EVENT_TIMES,
} from '../domain/club-event-page.js';

const pageFields = {
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(CLUB_EVENT_PAGE_MAX_LIMIT)
    .default(CLUB_EVENT_PAGE_DEFAULT_LIMIT),
  offset: z.coerce.number().int().min(0).max(CLUB_EVENT_PAGE_MAX_OFFSET).default(0),
};

export const clubEventPageQuerySchema = z.object({
  when: z.enum(CLUB_EVENT_TIMES).default('upcoming').meta({
    description:
      'upcoming: not ended yet, soonest first (cancelled ones included, with cancelledAt); past: ended, most recent first',
  }),
  ...pageFields,
});

export const attendeePageQuerySchema = z.object({
  status: z.enum(ATTENDANCE_STATUSES).default('going'),
  ...pageFields,
});

export type ClubEventPageRequest = z.infer<typeof clubEventPageQuerySchema>;

export type AttendeePageRequest = z.infer<typeof attendeePageQuerySchema>;
