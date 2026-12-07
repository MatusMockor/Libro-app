import { z } from 'zod';
import { uuidSchema } from './club-event-fields.schema.js';

export const clubEventParamsSchema = z.object({
  eventId: uuidSchema,
});

export type ClubEventParams = z.infer<typeof clubEventParamsSchema>;
