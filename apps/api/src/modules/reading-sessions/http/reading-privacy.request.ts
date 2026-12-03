import { z } from 'zod';
import { LIVE_SESSION_SHARINGS } from '../domain/live-session-sharing.js';
import { FOREST_AUDIENCES, READING_ACTIVITY_AUDIENCES } from '../domain/reading-privacy.js';

export const liveSessionsSharingSchema = z.enum(LIVE_SESSION_SHARINGS).meta({
  description:
    'Who sees your open reading session (book, place, progress) and can join it: followers or nobody',
});

export const readingActivitySharingSchema = z.enum(READING_ACTIVITY_AUDIENCES).meta({
  description:
    'Who sees in the feed that you started or finished a book (with your review): followers or nobody',
});

export const forestSharingSchema = z.enum(FOREST_AUDIENCES).meta({
  description: 'Who sees the trees of your finished books (your forest): followers or nobody',
});

export const readingPrivacyRequestSchema = z
  .object({
    liveSessions: liveSessionsSharingSchema.optional(),
    readingActivity: readingActivitySharingSchema.optional(),
    forest: forestSharingSchema.optional(),
  })
  .refine((settings) => Object.values(settings).some((setting) => setting !== undefined), {
    error: 'Send at least one of liveSessions, readingActivity and forest',
  })
  .meta({
    id: 'UpdateReadingPrivacy',
    description: 'The settings to change; a setting left out keeps its current value',
  });

export type ReadingPrivacyRequest = z.infer<typeof readingPrivacyRequestSchema>;
