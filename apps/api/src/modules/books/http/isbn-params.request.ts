import { z } from 'zod';
import { canonicalIsbn13 } from '../domain/isbn.js';

const ISBN_ERROR = 'must be a valid ISBN-10 or ISBN-13';

export const isbnParamsSchema = z.object({
  isbn: z
    .string()
    .max(20, { error: ISBN_ERROR })
    .transform((value, context) => {
      const isbn13 = /^[\dXx\s-]+$/.test(value) ? canonicalIsbn13(value) : undefined;
      if (isbn13 === undefined) {
        context.issues.push({ code: 'custom', input: value, message: ISBN_ERROR });
        return z.NEVER;
      }

      return isbn13;
    }),
});

export type IsbnParams = z.infer<typeof isbnParamsSchema>;
