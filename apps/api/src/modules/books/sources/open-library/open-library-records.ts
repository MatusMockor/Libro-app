import { z } from 'zod';
import { languageOfMarcCode } from '../../domain/catalogue-language.js';
import {
  cleanTitle,
  distinctAuthors,
  publishedYearOf,
  type CatalogueRecord,
} from '../../domain/catalogue-record.js';
import { canonicalIsbn13 } from '../../domain/isbn.js';
import { openLibraryAuthorId, openLibraryWorkId } from './open-library-ids.js';

const keyed = z.object({ key: z.string() });

export const openLibraryEditionSchema = z.object({
  title: z.string().optional(),
  subtitle: z.string().optional(),
  publish_date: z.string().optional(),
  isbn_13: z.array(z.string()).optional(),
  isbn_10: z.array(z.string()).optional(),
  languages: z.array(keyed).optional(),
  works: z.array(keyed).optional(),
});

export const openLibrarySearchSchema = z.object({
  docs: z.array(
    z.object({
      key: z.string().optional(),
      title: z.string().optional(),
      author_name: z.array(z.string()).optional(),
      author_key: z.array(z.string()).optional(),
    }),
  ),
});

export type OpenLibraryEdition = z.infer<typeof openLibraryEditionSchema>;
export type OpenLibraryWork = z.infer<typeof openLibrarySearchSchema>['docs'][number];

const LANGUAGE_KEY_PREFIX = '/languages/';
const YEAR = /\b(\d{4})\b/;

export function editionWorkId(edition: OpenLibraryEdition): string | null {
  return openLibraryWorkId(edition.works?.[0]?.key);
}

export function recordOfOpenLibrary(
  isbn13: string,
  edition: OpenLibraryEdition,
  work: OpenLibraryWork | undefined,
): CatalogueRecord | undefined {
  const isbns = new Set(
    [...(edition.isbn_13 ?? []), ...(edition.isbn_10 ?? [])]
      .map(canonicalIsbn13)
      .filter((isbn) => isbn !== undefined),
  );
  if (!isbns.has(isbn13)) {
    return undefined;
  }

  const workExternalId = editionWorkId(edition);
  const sameWork =
    workExternalId !== null && openLibraryWorkId(work?.key) === workExternalId ? work : undefined;
  const language = languageOf(edition);
  const editionTitle = cleanTitle(
    edition.subtitle ? `${edition.title ?? ''}: ${edition.subtitle}` : edition.title,
  );
  const title = cleanTitle(sameWork?.title) ?? editionTitle;
  if (language === undefined || title === undefined) {
    return undefined;
  }

  const year = YEAR.exec(edition.publish_date ?? '')?.[1];
  const publishedYear = publishedYearOf(year === undefined ? undefined : Number(year));

  return {
    source: 'open_library',
    workExternalId,
    title,
    authors: distinctAuthors(
      (sameWork?.author_name ?? []).map((name, index) => ({
        name,
        externalId: openLibraryAuthorId(sameWork?.author_key?.[index]),
      })),
    ),
    editions: [...isbns].map((isbn) => ({
      isbn13: isbn,
      language,
      title: editionTitle === title ? null : (editionTitle ?? null),
      publishedYear,
    })),
  };
}

function languageOf(edition: OpenLibraryEdition): string | undefined {
  return (edition.languages ?? [])
    .map(({ key }) => languageOfMarcCode(key.replace(LANGUAGE_KEY_PREFIX, '')))
    .find((language) => language !== undefined);
}
