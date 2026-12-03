import { z } from 'zod';
import type { LibraryItem, LibraryPage } from '../domain/shelf.js';

const bookSchema = z
  .object({
    id: z.uuid(),
    title: z.string(),
    authors: z.array(z.object({ id: z.uuid(), name: z.string() })),
  })
  .meta({ id: 'LibraryBook' });

export const libraryItemSchema = z
  .object({
    workId: z.uuid(),
    book: bookSchema
      .nullable()
      .meta({ description: 'The book; null when it is no longer in the catalogue' }),
    addedAt: z.iso
      .datetime()
      .nullable()
      .meta({ description: 'When the book was put on the want to read shelf; null on the others' }),
    readingId: z
      .uuid()
      .nullable()
      .meta({ description: 'The reading in progress or the latest finished reading of the book' }),
    startedAt: z.iso.datetime().nullable(),
    finishedAt: z.iso.datetime().nullable(),
  })
  .meta({ id: 'LibraryItem' });

export const libraryPageSchema = z
  .object({
    items: z.array(libraryItemSchema),
    nextOffset: z
      .int()
      .nullable()
      .meta({ description: 'Offset of the next page, null on the last' }),
  })
  .meta({ id: 'LibraryPage' });

export type LibraryItemResponse = z.infer<typeof libraryItemSchema>;

export type LibraryPageResponse = z.infer<typeof libraryPageSchema>;

export function toLibraryPageResponse({ items, nextOffset }: LibraryPage): LibraryPageResponse {
  return { items: items.map(toLibraryItemResponse), nextOffset };
}

function toLibraryItemResponse({
  workId,
  book,
  addedAt,
  readingId,
  startedAt,
  finishedAt,
}: LibraryItem): LibraryItemResponse {
  return {
    workId,
    book: book && {
      id: book.id,
      title: book.title,
      authors: book.authors.map(({ id, name }) => ({ id, name })),
    },
    addedAt: addedAt?.toISOString() ?? null,
    readingId,
    startedAt: startedAt?.toISOString() ?? null,
    finishedAt: finishedAt?.toISOString() ?? null,
  };
}
