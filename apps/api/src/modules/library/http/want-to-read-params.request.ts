import { z } from 'zod';

export const wantToReadParamsSchema = z.object({
  workId: z.uuid().overwrite((id) => id.toLowerCase()),
});

export type WantToReadParams = z.infer<typeof wantToReadParamsSchema>;
