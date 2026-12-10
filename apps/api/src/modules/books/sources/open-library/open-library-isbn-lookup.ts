import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { z } from 'zod';
import type { Env } from '../../../../config/env.schema.js';
import type { IsbnLookup, IsbnLookupSource } from '../../application/catalogue-sources.js';
import { RequestPacer } from '../request-pacer.js';
import { OPEN_LIBRARY_FETCH, type OpenLibraryFetch } from './open-library-fetch.js';
import {
  openLibraryEditionSchema,
  openLibrarySearchSchema,
  recordOfOpenLibrary,
} from './open-library-records.js';

export const OPEN_LIBRARY_BASE_URL = 'https://openlibrary.org';

const REQUEST_TIMEOUT_MS = 5000;
const USER_AGENT = 'read-more (Libro Club book app)';

type Fetched<T> =
  | { readonly status: 'ok'; readonly body: T }
  | { readonly status: 'not_found' }
  | { readonly status: 'retryable_error'; readonly reason: string };

@Injectable()
export class OpenLibraryIsbnLookup implements IsbnLookupSource {
  readonly name = 'open_library' as const;
  private readonly pacer: RequestPacer;
  private readonly userAgent: string;

  constructor(
    @Inject(OPEN_LIBRARY_FETCH) private readonly fetchUrl: OpenLibraryFetch,
    config: ConfigService<Env, true>,
  ) {
    this.pacer = new RequestPacer(
      config.get('OPEN_LIBRARY_MIN_REQUEST_INTERVAL_MS', { infer: true }),
    );
    const contact = config.get('OPEN_LIBRARY_CONTACT', { infer: true });
    this.userAgent = contact === undefined ? USER_AGENT : `${USER_AGENT} ${contact}`;
  }

  async lookup(isbn13: string): Promise<IsbnLookup> {
    const edition = await this.get(`/isbn/${isbn13}.json`, openLibraryEditionSchema);
    if (edition.status !== 'ok') {
      return edition;
    }

    const search = await this.get(
      `/search.json?isbn=${isbn13}&fields=key,title,author_name,author_key&limit=1`,
      openLibrarySearchSchema,
    );
    if (search.status === 'retryable_error') {
      return search;
    }

    const work = search.status === 'ok' ? search.body.docs[0] : undefined;
    const record = recordOfOpenLibrary(isbn13, edition.body, work);

    return record ? { status: 'found', record } : { status: 'not_found' };
  }

  private async get<T>(path: string, schema: z.ZodType<T>): Promise<Fetched<T>> {
    const response = await this.pacer.paced(() =>
      this.fetchUrl(`${OPEN_LIBRARY_BASE_URL}${path}`, {
        headers: { Accept: 'application/json', 'User-Agent': this.userAgent },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      }),
    );
    if (response.status === 404) {
      return { status: 'not_found' };
    }

    if (!response.ok) {
      return { status: 'retryable_error', reason: `HTTP ${String(response.status)}` };
    }

    const parsed = schema.safeParse(await response.json().catch(() => undefined));

    return parsed.success
      ? { status: 'ok', body: parsed.data }
      : { status: 'retryable_error', reason: 'unexpected response body' };
  }
}
