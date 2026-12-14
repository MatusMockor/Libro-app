import { Injectable } from '@nestjs/common';
import type { IsbnLookup, IsbnLookupSource } from '../../application/catalogue-sources.js';
import { OpenLibraryClient, type OpenLibraryGet } from './open-library-client.js';
import {
  editionWorkId,
  openLibraryEditionSchema,
  openLibrarySearchSchema,
  recordOfOpenLibrary,
} from './open-library-records.js';

@Injectable()
export class OpenLibraryIsbnLookup implements IsbnLookupSource {
  readonly name = 'open_library' as const;

  constructor(private readonly client: OpenLibraryClient) {}

  lookup(isbn13: string): Promise<IsbnLookup> {
    return this.client.withinDeadline((get) => lookupWith(get, isbn13));
  }
}

async function lookupWith(get: OpenLibraryGet, isbn13: string): Promise<IsbnLookup> {
  const edition = await get(`/isbn/${isbn13}.json`, openLibraryEditionSchema);
  if (edition.status !== 'ok') {
    return edition;
  }

  const workId = editionWorkId(edition.body);
  const search =
    workId === null
      ? undefined
      : await get(
          `/search.json?isbn=${isbn13}&fields=key,title,author_name,author_key&limit=1`,
          openLibrarySearchSchema,
        );
  if (search?.status === 'retryable_error') {
    return search;
  }

  const work = search?.status === 'ok' ? search.body.docs[0] : undefined;
  const record = recordOfOpenLibrary(isbn13, edition.body, work);

  return record ? { status: 'found', record } : { status: 'not_found' };
}
