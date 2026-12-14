import type { CatalogueSourceName } from './catalogue-source-name.js';

export const MAX_BOOK_CANDIDATES = 20;

export interface BookCandidate {
  readonly source: CatalogueSourceName;
  readonly workExternalId: string | null;
  readonly isbn13: string;
  readonly title: string;
  readonly authors: readonly string[];
  readonly language: string;
  readonly publishedYear: number | null;
}

export interface BookCandidateQuery {
  readonly text: string;
  readonly limit: number;
}
