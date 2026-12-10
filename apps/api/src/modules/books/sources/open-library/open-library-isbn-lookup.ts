import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { z } from 'zod';
import type { Env } from '../../../../config/env.schema.js';
import type { IsbnLookup, IsbnLookupSource } from '../../application/catalogue-sources.js';
import { RequestPacer, RequestQueueFullError } from '../request-pacer.js';
import { OPEN_LIBRARY_FETCH, type OpenLibraryFetch } from './open-library-fetch.js';
import {
  editionWorkId,
  openLibraryEditionSchema,
  openLibrarySearchSchema,
  recordOfOpenLibrary,
} from './open-library-records.js';

export const OPEN_LIBRARY_BASE_URL = 'https://openlibrary.org';

const OPEN_LIBRARY_HOST = 'openlibrary.org';
const USER_AGENT = 'read-more (Libro Club book app)';
const MAX_REDIRECTS = 3;
const MAX_WAITING_REQUESTS = 8;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

type Fetched<T> =
  | { readonly status: 'ok'; readonly body: T }
  | { readonly status: 'not_found' }
  | { readonly status: 'retryable_error'; readonly reason: string };

class RefusedRedirectError extends Error {}

@Injectable()
export class OpenLibraryIsbnLookup implements IsbnLookupSource {
  readonly name = 'open_library' as const;
  private readonly pacer: RequestPacer;
  private readonly userAgent: string;
  private readonly timeoutMs: number;

  constructor(
    @Inject(OPEN_LIBRARY_FETCH) private readonly fetchUrl: OpenLibraryFetch,
    config: ConfigService<Env, true>,
  ) {
    this.pacer = new RequestPacer(
      config.get('OPEN_LIBRARY_MIN_REQUEST_INTERVAL_MS', { infer: true }),
      MAX_WAITING_REQUESTS,
    );
    this.timeoutMs = config.get('OPEN_LIBRARY_LOOKUP_TIMEOUT_MS', { infer: true });
    const contact = config.get('OPEN_LIBRARY_CONTACT', { infer: true });
    this.userAgent = contact === undefined ? USER_AGENT : `${USER_AGENT} ${contact}`;
  }

  async lookup(isbn13: string): Promise<IsbnLookup> {
    const signal = AbortSignal.timeout(this.timeoutMs);
    try {
      return await this.lookupWithin(isbn13, signal);
    } catch (error) {
      if (signal.aborted) {
        return { status: 'retryable_error', reason: 'timed out' };
      }

      if (error instanceof RequestQueueFullError || error instanceof RefusedRedirectError) {
        return { status: 'retryable_error', reason: error.message };
      }

      throw error;
    }
  }

  private async lookupWithin(isbn13: string, signal: AbortSignal): Promise<IsbnLookup> {
    const edition = await this.get(`/isbn/${isbn13}.json`, openLibraryEditionSchema, signal);
    if (edition.status !== 'ok') {
      return edition;
    }

    const workId = editionWorkId(edition.body);
    const search =
      workId === null
        ? undefined
        : await this.get(
            `/search.json?isbn=${isbn13}&fields=key,title,author_name,author_key&limit=1`,
            openLibrarySearchSchema,
            signal,
          );
    if (search?.status === 'retryable_error') {
      return search;
    }

    const work = search?.status === 'ok' ? search.body.docs[0] : undefined;
    const record = recordOfOpenLibrary(isbn13, edition.body, work);

    return record ? { status: 'found', record } : { status: 'not_found' };
  }

  private async get<T>(
    path: string,
    schema: z.ZodType<T>,
    signal: AbortSignal,
  ): Promise<Fetched<T>> {
    const response = await this.fetchFollowingRedirects(
      `${OPEN_LIBRARY_BASE_URL}${path}`,
      signal,
      MAX_REDIRECTS,
    );
    if (response.status === 404) {
      await discardBody(response);
      return { status: 'not_found' };
    }

    if (!response.ok) {
      await discardBody(response);
      return { status: 'retryable_error', reason: `HTTP ${String(response.status)}` };
    }

    const parsed = schema.safeParse(await response.json().catch(() => undefined));

    return parsed.success
      ? { status: 'ok', body: parsed.data }
      : { status: 'retryable_error', reason: 'unexpected response body' };
  }

  private async fetchFollowingRedirects(
    url: string,
    signal: AbortSignal,
    redirectsLeft: number,
  ): Promise<Response> {
    const response = await this.pacer.paced(
      () =>
        this.fetchUrl(url, {
          headers: { Accept: 'application/json', 'User-Agent': this.userAgent },
          redirect: 'manual',
          signal,
        }),
      signal,
    );
    if (!REDIRECT_STATUSES.has(response.status)) {
      return response;
    }

    await discardBody(response);
    const target = allowedRedirect(response.headers.get('Location'), url);
    if (target === undefined || redirectsLeft === 0) {
      throw new RefusedRedirectError('Open Library answered with a redirect that is not followed');
    }

    return this.fetchFollowingRedirects(target, signal, redirectsLeft - 1);
  }
}

function allowedRedirect(location: string | null, from: string): string | undefined {
  if (location === null) {
    return undefined;
  }

  const target = URL.parse(location, from);
  if (target?.protocol !== 'https:' || target.host !== OPEN_LIBRARY_HOST) {
    return undefined;
  }

  return target.href;
}

async function discardBody(response: Response): Promise<void> {
  await response.body?.cancel().catch(() => undefined);
}
