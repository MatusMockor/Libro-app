import { z } from 'zod';
import { MAX_BOOK_CANDIDATES } from '../domain/book-candidate.js';

export const bookCandidatesQuerySchema = z.object({
  q: z.string().trim().min(2).max(100).meta({
    description: 'Words of the title or an author name, looked up in the catalogue sources',
    example: 'the hobbit',
  }),
  limit: z.coerce.number().int().min(1).max(MAX_BOOK_CANDIDATES).default(10),
});

export type BookCandidatesQuery = z.infer<typeof bookCandidatesQuerySchema>;
