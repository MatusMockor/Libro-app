import { z } from 'zod';

const uuidSchema = z.uuid().overwrite((id) => id.toLowerCase());

export const sharedForestParamsSchema = z.object({
  userId: uuidSchema,
});

export const sharedTreeParamsSchema = z.object({
  userId: uuidSchema,
  readingId: uuidSchema,
});

export type SharedForestParams = z.infer<typeof sharedForestParamsSchema>;

export type SharedTreeParams = z.infer<typeof sharedTreeParamsSchema>;
