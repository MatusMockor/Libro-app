import type { OpenLibraryFetch } from '../../src/modules/books/sources/open-library/open-library-fetch.js';

type Answer =
  | { readonly kind: 'json'; readonly status: number; readonly body: unknown }
  | { readonly kind: 'fails' }
  | { readonly kind: 'hangs' }
  | { readonly kind: 'redirect'; readonly status: number; readonly location: string }
  | { readonly kind: 'raw'; readonly body: string };

export interface TitleSearchRoute {
  readonly titleSearch: string;
}

export type FakeOpenLibraryRoute = string | TitleSearchRoute;

export interface FakeOpenLibraryRequest {
  readonly url: string;
  readonly userAgent: string | null;
  readonly redirect: RequestRedirect | undefined;
}

export const DEFAULT_LANGUAGE_CLAUSE = ' language:(slo OR slk OR cze OR ces OR eng)';

export class FakeOpenLibrary {
  readonly requests: FakeOpenLibraryRequest[] = [];
  private readonly answers = new Map<string, Answer>();
  private readonly titleSearches = new Map<string, Answer>();
  private held: Promise<void> | undefined;

  constructor(private readonly languageClause = DEFAULT_LANGUAGE_CLAUSE) {}

  readonly fetch: OpenLibraryFetch = async (url, init) => {
    this.requests.push({
      url,
      userAgent: new Headers(init.headers).get('User-Agent'),
      redirect: init.redirect,
    });
    await this.held;
    const answer = this.answerFor(new URL(url));
    if (answer === undefined) {
      return Response.json({ error: 'notfound' }, { status: 404 });
    }

    return respond(answer, init.signal ?? undefined);
  };

  answer(route: FakeOpenLibraryRoute, body: unknown, status = 200): this {
    return this.set(route, { kind: 'json', status, body });
  }

  answerRaw(route: FakeOpenLibraryRoute, body: string): this {
    return this.set(route, { kind: 'raw', body });
  }

  failNetwork(route: FakeOpenLibraryRoute): this {
    return this.set(route, { kind: 'fails' });
  }

  hang(route: FakeOpenLibraryRoute): this {
    return this.set(route, { kind: 'hangs' });
  }

  redirect(route: FakeOpenLibraryRoute, location: string, status = 302): this {
    return this.set(route, { kind: 'redirect', status, location });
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

  titleSearch(q: string, docs: readonly unknown[]): this {
    return this.answer({ titleSearch: q }, { numFound: docs.length, docs });
  }

  reset(): void {
    this.requests.length = 0;
    this.answers.clear();
    this.titleSearches.clear();
    this.held = undefined;
  }

  private set(route: FakeOpenLibraryRoute, answer: Answer): this {
    if (typeof route === 'string') {
      this.answers.set(route, answer);
      return this;
    }

    this.titleSearches.set(`${route.titleSearch}${this.languageClause}`, answer);
    return this;
  }

  private answerFor(target: URL): Answer | undefined {
    const q = target.searchParams.get('q');
    if (target.pathname === '/search.json' && q !== null) {
      return this.titleSearches.get(q);
    }

    return this.answers.get(target.pathname + target.search);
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

  if (answer.kind === 'raw') {
    return Promise.resolve(
      new Response(answer.body, { status: 200, headers: { 'Content-Type': 'application/json' } }),
    );
  }

  return Promise.resolve(Response.json(answer.body, { status: answer.status }));
}

export function searchPath(isbn13: string): string {
  return `/search.json?isbn=${isbn13}&fields=key,title,author_name,author_key&limit=1`;
}
