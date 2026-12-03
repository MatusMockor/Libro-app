import { z } from 'zod';
import { LIBRARY_PAGE_MAX_OFFSET, SHELVES } from '../domain/shelf.js';

export const libraryPageQuerySchema = z.object({
  shelf: z.enum(SHELVES).meta({
    description:
      'want_to_read: books saved for later; reading: books being read; read: finished books, one item per book',
  }),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(LIBRARY_PAGE_MAX_OFFSET).default(0),
});

export type LibraryPageRequest = z.infer<typeof libraryPageQuerySchema>;
