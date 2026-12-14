import type { OpenLibraryFetch } from '../../src/modules/books/sources/open-library/open-library-fetch.js';
import { openLibraryTitleSearchPath } from '../../src/modules/books/sources/open-library/open-library-title-search.js';

type Answer =
  | { readonly kind: 'json'; readonly status: number; readonly body: unknown }
  | { readonly kind: 'fails' }
  | { readonly kind: 'hangs' }
  | { readonly kind: 'redirect'; readonly status: number; readonly location: string };

export interface FakeOpenLibraryRequest {
  readonly url: string;
  readonly userAgent: string | null;
  readonly redirect: RequestRedirect | undefined;
}

export class FakeOpenLibrary {
  readonly requests: FakeOpenLibraryRequest[] = [];
  private readonly answers = new Map<string, Answer>();
  private held: Promise<void> | undefined;

  readonly fetch: OpenLibraryFetch = async (url, init) => {
    this.requests.push({
      url,
      userAgent: new Headers(init.headers).get('User-Agent'),
      redirect: init.redirect,
    });
    await this.held;
    const target = new URL(url);
    const answer = this.answers.get(target.pathname + target.search);
    if (answer === undefined) {
      return Response.json({ error: 'notfound' }, { status: 404 });
    }

    return respond(answer, init.signal ?? undefined);
  };

  answer(path: string, body: unknown, status = 200): this {
    this.answers.set(path, { kind: 'json', status, body });
    return this;
  }

  failNetwork(path: string): this {
    this.answers.set(path, { kind: 'fails' });
    return this;
  }

  hang(path: string): this {
    this.answers.set(path, { kind: 'hangs' });
    return this;
  }

  redirect(path: string, location: string, status = 302): this {
    this.answers.set(path, { kind: 'redirect', status, location });
    return this;
  }

  hold(): () => void {
    let release: () => void = () => undefined;
    this.held = new Promise<void>((resolve) => {
      release = resolve;
    });

    return () => {
      this.held = undefined;
      release();
    };
  }

  edition(isbn13: string, body: unknown, status = 200): this {
    return this.answer(`/isbn/${isbn13}.json`, body, status);
  }

  work(isbn13: string, docs: readonly unknown[]): this {
    return this.answer(searchPath(isbn13), { numFound: docs.length, docs });
  }

  titleSearch(text: string, docs: readonly unknown[]): this {
    return this.answer(openLibraryTitleSearchPath(text), { numFound: docs.length, docs });
  }

  reset(): void {
    this.requests.length = 0;
    this.answers.clear();
    this.held = undefined;
  }
}

function respond(answer: Answer, signal: AbortSignal | undefined): Promise<Response> {
  if (answer.kind === 'fails') {
    return Promise.reject(new TypeError('fetch failed'));
  }

  if (answer.kind === 'hangs') {
    return new Promise((_resolve, reject) => {
      signal?.addEventListener('abort', () => {
        reject(signal.reason as Error);
      });
    });
  }

  if (answer.kind === 'redirect') {
    return Promise.resolve(
      new Response(null, { status: answer.status, headers: { Location: answer.location } }),
    );
  }

  return Promise.resolve(Response.json(answer.body, { status: answer.status }));
}

export function searchPath(isbn13: string): string {
  return `/search.json?isbn=${isbn13}&fields=key,title,author_name,author_key&limit=1`;
}
