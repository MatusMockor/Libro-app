import { Injectable } from '@nestjs/common';
import type { TitleSearch, TitleSearchSource } from '../../application/catalogue-sources.js';
import { MAX_BOOK_CANDIDATES } from '../../domain/book-candidate.js';
import {
  candidatesOfOpenLibrary,
  OPEN_LIBRARY_SEARCH_FIELDS,
  openLibraryTitleSearchSchema,
} from './open-library-candidates.js';
import { OpenLibraryClient } from './open-library-client.js';

const SOLR_SPECIAL_CHARACTERS = /[+\-&|!(){}[\]^"~*?:\\/]/g;

function escapedSolrQuery(text: string): string {
  return text.replace(SOLR_SPECIAL_CHARACTERS, '\\$&');
}

function openLibraryTitleSearchPath(text: string): string {
  const query = new URLSearchParams({
    q: escapedSolrQuery(text),
    fields: OPEN_LIBRARY_SEARCH_FIELDS,
    limit: String(MAX_BOOK_CANDIDATES),
  });

  return `/search.json?${query.toString()}`;
}

@Injectable()
export class OpenLibraryTitleSearch implements TitleSearchSource {
  readonly name = 'open_library' as const;

  constructor(private readonly client: OpenLibraryClient) {}

  search(text: string): Promise<TitleSearch> {
    return this.client.withinTitleSearchBudget(async (get): Promise<TitleSearch> => {
      const found = await get(openLibraryTitleSearchPath(text), openLibraryTitleSearchSchema);
      if (found.status === 'retryable_error') {
        return found;
      }

      if (found.status === 'not_found') {
        return { status: 'retryable_error', reason: 'search answered 404' };
      }

      return { status: 'found', candidates: candidatesOfOpenLibrary(found.body.docs) };
    });
  }
}
