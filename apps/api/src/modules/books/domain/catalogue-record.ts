import type { CatalogueSourceName } from './catalogue-source-name.js';

export const MAX_RECORD_TITLE_LENGTH = 500;
export const MAX_RECORD_AUTHOR_NAME_LENGTH = 200;
export const MAX_RECORD_AUTHORS = 10;
export const MIN_PUBLISHED_YEAR = 1000;
export const MAX_PUBLISHED_YEAR = 2100;

export interface CatalogueAuthor {
  readonly name: string;
  readonly externalId: string | null;
}

export interface CatalogueEdition {
  readonly isbn13: string;
  readonly language: string;
  readonly title: string | null;
  readonly publishedYear: number | null;
}

export interface CatalogueRecord {
  readonly source: CatalogueSourceName;
  readonly workExternalId: string | null;
  readonly title: string;
  readonly authors: readonly CatalogueAuthor[];
  readonly editions: readonly CatalogueEdition[];
}

export type RecordRelevance =
  | { readonly relevant: true; readonly record: CatalogueRecord }
  | { readonly relevant: false; readonly reason: string };

export function relevantRecord(
  record: CatalogueRecord,
  languages: readonly string[],
): RecordRelevance {
  const editions = distinctByIsbn(
    record.editions.filter((edition) => languages.includes(edition.language)),
  );
  if (editions.length === 0) {
    return { relevant: false, reason: 'no edition in an imported language' };
  }

  return { relevant: true, record: { ...record, editions } };
}

export function cleanTitle(value: string | undefined): string | undefined {
  const title = value?.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!title) {
    return undefined;
  }

  return codePointPrefix(title, MAX_RECORD_TITLE_LENGTH);
}

export function publishedYearOf(value: number | undefined): number | null {
  if (value === undefined || !Number.isInteger(value)) {
    return null;
  }

  return value >= MIN_PUBLISHED_YEAR && value <= MAX_PUBLISHED_YEAR ? value : null;
}

export function distinctAuthors(authors: readonly CatalogueAuthor[]): CatalogueAuthor[] {
  const seen = new Set<string>();

  return authors
    .map((author) => ({
      name: codePointPrefix(
        author.name.normalize('NFC').replace(/\s+/g, ' ').trim(),
        MAX_RECORD_AUTHOR_NAME_LENGTH,
      ),
      externalId: author.externalId,
    }))
    .filter((author) => {
      if (author.name === '') {
        return false;
      }

      if (author.externalId === null) {
        return true;
      }

      if (seen.has(author.externalId)) {
        return false;
      }

      seen.add(author.externalId);
      return true;
    })
    .slice(0, MAX_RECORD_AUTHORS);
}

function distinctByIsbn(editions: readonly CatalogueEdition[]): CatalogueEdition[] {
  const seen = new Set<string>();

  return editions.filter((edition) => {
    if (seen.has(edition.isbn13)) {
      return false;
    }

    seen.add(edition.isbn13);
    return true;
  });
}

function codePointPrefix(value: string, maxCodePoints: number): string {
  return Array.from(value).slice(0, maxCodePoints).join('');
}
