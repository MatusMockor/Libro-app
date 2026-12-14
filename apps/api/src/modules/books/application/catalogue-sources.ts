import type { BookCandidate } from '../domain/book-candidate.js';
import type { CatalogueRecord } from '../domain/catalogue-record.js';
import type { CatalogueSourceName } from '../domain/catalogue-source-name.js';

export const ISBN_LOOKUP_SOURCES = Symbol('ISBN_LOOKUP_SOURCES');
export const CATALOGUE_DUMP_READERS = Symbol('CATALOGUE_DUMP_READERS');

export type IsbnLookup =
  | { readonly status: 'found'; readonly record: CatalogueRecord }
  | { readonly status: 'not_found' }
  | { readonly status: 'retryable_error'; readonly reason: string };

export interface IsbnLookupSource {
  readonly name: CatalogueSourceName;
  lookup(isbn13: string): Promise<IsbnLookup>;
}

export type DumpItem =
  | { readonly kind: 'record'; readonly record: CatalogueRecord }
  | { readonly kind: 'filtered'; readonly reason: string }
  | { readonly kind: 'malformed'; readonly reason: string };

export interface CatalogueDumpReader {
  readonly sources: readonly CatalogueSourceName[];
  fingerprint(input: string): Promise<string>;
  read(source: CatalogueSourceName, input: string): AsyncIterable<DumpItem>;
}

export const TITLE_SEARCH_SOURCES = Symbol('TITLE_SEARCH_SOURCES');

export type TitleSearch =
  | { readonly status: 'found'; readonly candidates: readonly BookCandidate[] }
  | { readonly status: 'retryable_error'; readonly reason: string };

export interface TitleSearchSource {
  readonly name: CatalogueSourceName;
  search(text: string): Promise<TitleSearch>;
}
