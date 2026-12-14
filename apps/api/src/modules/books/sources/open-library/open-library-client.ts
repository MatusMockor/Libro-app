import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { z } from 'zod';
import type { Env } from '../../../../config/env.schema.js';
import { RequestPacer, RequestQueueFullError } from '../request-pacer.js';
import { OPEN_LIBRARY_FETCH, type OpenLibraryFetch } from './open-library-fetch.js';

export const OPEN_LIBRARY_BASE_URL = 'https://openlibrary.org';

const OPEN_LIBRARY_HOST = 'openlibrary.org';
const USER_AGENT = 'read-more (Libro Club book app)';
const MAX_REDIRECTS = 3;
const MAX_WAITING_REQUESTS = 8;
export const MAX_RUNNING_TITLE_SEARCHES = 3;
export const MAX_OPEN_LIBRARY_RESPONSE_BYTES = 1024 * 1024;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export type OpenLibraryAnswer<T> =
  | { readonly status: 'ok'; readonly body: T }
  | { readonly status: 'not_found' }
  | { readonly status: 'retryable_error'; readonly reason: string };

export type OpenLibraryFailure = Extract<
  OpenLibraryAnswer<never>,
  { readonly status: 'retryable_error' }
>;

export type OpenLibraryGet = <T>(
  path: string,
  schema: z.ZodType<T>,
) => Promise<OpenLibraryAnswer<T>>;

class RefusedRedirectError extends Error {}

@Injectable()
export class OpenLibraryClient {
  private readonly pacer: RequestPacer;
  private readonly userAgent: string;
  private readonly timeoutMs: number;
  private runningTitleSearches = 0;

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

  async withinDeadline<T>(
    work: (get: OpenLibraryGet) => Promise<T>,
  ): Promise<T | OpenLibraryFailure> {
    const signal = AbortSignal.timeout(this.timeoutMs);
    try {
      return await work((path, schema) => this.get(path, schema, signal));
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

  async withinTitleSearchBudget<T>(
    work: (get: OpenLibraryGet) => Promise<T>,
  ): Promise<T | OpenLibraryFailure> {
    if (this.runningTitleSearches >= MAX_RUNNING_TITLE_SEARCHES) {
      return { status: 'retryable_error', reason: 'too many title searches are running' };
    }

    this.runningTitleSearches += 1;
    try {
      return await this.withinDeadline(work);
    } finally {
      this.runningTitleSearches -= 1;
    }
  }

  private async get<T>(
    path: string,
    schema: z.ZodType<T>,
    signal: AbortSignal,
  ): Promise<OpenLibraryAnswer<T>> {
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

    const body = await boundedJsonOf(response, MAX_OPEN_LIBRARY_RESPONSE_BYTES);
    if (body.status === 'too_large') {
      return { status: 'retryable_error', reason: 'response body too large' };
    }

    const parsed = schema.safeParse(body.value);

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

type BoundedJson =
  { readonly status: 'read'; readonly value: unknown } | { readonly status: 'too_large' };

async function boundedJsonOf(response: Response, maxBytes: number): Promise<BoundedJson> {
  const declared = Number(response.headers.get('Content-Length') ?? Number.NaN);
  if (declared > maxBytes) {
    await discardBody(response);
    return { status: 'too_large' };
  }

  const reader = response.body?.getReader();
  if (reader === undefined) {
    return { status: 'read', value: undefined };
  }

  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      return { status: 'read', value: parsedJson(Buffer.concat(chunks, size).toString('utf8')) };
    }

    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return { status: 'too_large' };
    }

    chunks.push(value);
  }
}

function parsedJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
