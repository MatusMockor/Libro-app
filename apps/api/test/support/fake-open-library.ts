import type { OpenLibraryFetch } from '../../src/modules/books/sources/open-library/open-library-fetch.js';

type Answer = { readonly status: number; readonly body: unknown } | { readonly fails: true };

export interface FakeOpenLibraryRequest {
  readonly url: string;
  readonly userAgent: string | null;
}

export class FakeOpenLibrary {
  readonly requests: FakeOpenLibraryRequest[] = [];
  private readonly answers = new Map<string, Answer>();

  readonly fetch: OpenLibraryFetch = (url, init) => {
    this.requests.push({ url, userAgent: new Headers(init.headers).get('User-Agent') });
    const answer = this.answers.get(new URL(url).pathname + new URL(url).search);
    if (answer === undefined) {
      return Promise.resolve(Response.json({ error: 'notfound' }, { status: 404 }));
    }

    if ('fails' in answer) {
      return Promise.reject(new TypeError('fetch failed'));
    }

    return Promise.resolve(Response.json(answer.body, { status: answer.status }));
  };

  answer(path: string, body: unknown, status = 200): this {
    this.answers.set(path, { status, body });
    return this;
  }

  failNetwork(path: string): this {
    this.answers.set(path, { fails: true });
    return this;
  }

  edition(isbn13: string, body: unknown, status = 200): this {
    return this.answer(`/isbn/${isbn13}.json`, body, status);
  }

  work(isbn13: string, docs: readonly unknown[]): this {
    return this.answer(searchPath(isbn13), { numFound: docs.length, docs });
  }

  reset(): void {
    this.requests.length = 0;
    this.answers.clear();
  }
}

export function searchPath(isbn13: string): string {
  return `/search.json?isbn=${isbn13}&fields=key,title,author_name,author_key&limit=1`;
}
