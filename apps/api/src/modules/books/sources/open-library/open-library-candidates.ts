import { z } from 'zod';
import { MAX_BOOK_CANDIDATES, type BookCandidate } from '../../domain/book-candidate.js';
import { languageOfMarcCode } from '../../domain/catalogue-language.js';
import { cleanTitle, distinctAuthors, publishedYearOf } from '../../domain/catalogue-record.js';
import { canonicalIsbn13 } from '../../domain/isbn.js';
import { openLibraryWorkId } from './open-library-ids.js';

export const OPEN_LIBRARY_SEARCH_FIELDS = [
  'key',
  'title',
  'author_name',
  'editions',
  'editions.title',
  'editions.isbn',
  'editions.language',
  'editions.publish_date',
].join(',');

export const openLibraryTitleSearchSchema = z.object({
  docs: z.array(
    z.object({
      key: z.string().optional(),
      title: z.string().optional(),
      author_name: z.array(z.string()).optional(),
      editions: z
        .object({
          docs: z.array(
            z.object({
              title: z.string().optional(),
              isbn: z.array(z.string()).optional(),
              language: z.array(z.string()).optional(),
              publish_date: z.array(z.string()).optional(),
            }),
          ),
        })
        .optional(),
    }),
  ),
});

type OpenLibrarySearchDoc = z.infer<typeof openLibraryTitleSearchSchema>['docs'][number];
type OpenLibrarySearchEdition = NonNullable<OpenLibrarySearchDoc['editions']>['docs'][number];

const YEAR = /\b(\d{4})\b/;

export function candidatesOfOpenLibrary(docs: readonly OpenLibrarySearchDoc[]): BookCandidate[] {
  return docs.slice(0, MAX_BOOK_CANDIDATES).flatMap((doc) => {
    const candidate = candidateOf(doc);

    return candidate ? [candidate] : [];
  });
}

function candidateOf(doc: OpenLibrarySearchDoc): BookCandidate | undefined {
  const edition = doc.editions?.docs[0];
  if (edition === undefined) {
    return undefined;
  }

  const isbn13 = isbn13Of(edition);
  const language = (edition.language ?? [])
    .map((code) => languageOfMarcCode(code))
    .find((code) => code !== undefined);
  const title = cleanTitle(doc.title) ?? cleanTitle(edition.title);
  if (isbn13 === undefined || language === undefined || title === undefined) {
    return undefined;
  }

  const year = YEAR.exec(edition.publish_date?.[0] ?? '')?.[1];

  return {
    source: 'open_library',
    workExternalId: openLibraryWorkId(doc.key),
    isbn13,
    title,
    authors: distinctAuthors(
      (doc.author_name ?? []).map((name) => ({ name, externalId: null })),
    ).map(({ name }) => name),
    language,
    publishedYear: publishedYearOf(year === undefined ? undefined : Number(year)),
  };
}

function isbn13Of(edition: OpenLibrarySearchEdition): string | undefined {
  const isbns = (edition.isbn ?? []).map(canonicalIsbn13).filter((isbn) => isbn !== undefined);

  return isbns[0];
}
