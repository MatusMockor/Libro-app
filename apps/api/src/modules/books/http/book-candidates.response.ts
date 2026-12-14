import { z } from 'zod';
import type { BookCandidate } from '../domain/book-candidate.js';

export const bookCandidatesSchema = z
  .object({
    items: z.array(
      z
        .object({
          isbn13: z.string().meta({
            description:
              'ISBN-13 of the edition; GET /v1/books/by-isbn/{isbn13} stores the book and answers its id',
          }),
          title: z.string(),
          authors: z.array(z.object({ name: z.string() })),
          language: z.string().meta({ description: 'ISO 639-1 code of the edition' }),
          publishedYear: z.int().nullable(),
        })
        .meta({ id: 'BookCandidate' }),
    ),
  })
  .meta({ id: 'BookCandidates' });

export type BookCandidatesResponse = z.infer<typeof bookCandidatesSchema>;

export function toBookCandidatesResponse(
  candidates: readonly BookCandidate[],
): BookCandidatesResponse {
  return {
    items: candidates.map(({ isbn13, title, authors, language, publishedYear }) => ({
      isbn13,
      title,
      authors: authors.map((name) => ({ name })),
      language,
      publishedYear,
    })),
  };
}
