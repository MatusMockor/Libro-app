import { z } from 'zod';
import type { ReadingPrivacy } from '../domain/reading-privacy.js';
import {
  forestSharingSchema,
  liveSessionsSharingSchema,
  readingActivitySharingSchema,
} from './reading-privacy.request.js';

export const readingPrivacySchema = z
  .object({
    liveSessions: liveSessionsSharingSchema,
    readingActivity: readingActivitySharingSchema,
    forest: forestSharingSchema,
  })
  .meta({ id: 'ReadingPrivacy' });

export type ReadingPrivacyResponse = z.infer<typeof readingPrivacySchema>;

export function toReadingPrivacyResponse({
  liveSessions,
  readingActivity,
  forest,
}: ReadingPrivacy): ReadingPrivacyResponse {
  return { liveSessions, readingActivity, forest };
}
