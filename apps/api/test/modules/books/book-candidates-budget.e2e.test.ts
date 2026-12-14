import { describe, expect, vi } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import { MAX_RUNNING_TITLE_SEARCHES } from '../../../src/modules/books/sources/open-library/open-library-client.js';
import { OPEN_LIBRARY_FETCH } from '../../../src/modules/books/sources/open-library/open-library-fetch.js';
import { FakeOpenLibrary, searchPath } from '../../support/fake-open-library.js';

vi.stubEnv('ISBN_LOOKUP_SOURCES', 'open_library');
vi.stubEnv('OPEN_LIBRARY_CONTACT', 'books@readmore.example.test');
vi.stubEnv('OPEN_LIBRARY_LOOKUP_TIMEOUT_MS', '2000');
vi.stubEnv('OPEN_LIBRARY_MIN_REQUEST_INTERVAL_MS', '100');

const { integrationTest } = await import('../../support/integration-test.js');

const openLibrary = new FakeOpenLibrary();

const MATILDA_ISBN = '9780140328721';
const SEARCHES = 12;

const test = integrationTest({
  configure: (builder) => builder.overrideProvider(OPEN_LIBRARY_FETCH).useValue(openLibrary.fetch),
});

describe('GET /v1/books/candidates with the title search budget full', () => {
  test('refuses further title searches at once and leaves the shared queue to the ISBN lookup', async ({
    http,
    signIn,
  }) => {
    const { authorization } = await signIn();
    openLibrary
      .edition(MATILDA_ISBN, {
        title: 'Matilda',
        isbn_13: [MATILDA_ISBN],
        languages: [{ key: '/languages/eng' }],
        works: [{ key: '/works/OL45804W' }],
      })
      .work(MATILDA_ISBN, [
        { key: '/works/OL45804W', title: 'Matilda', author_name: ['Roald Dahl'] },
      ]);
    Array.from({ length: SEARCHES }, (_, index) => `search ${String(index)}`).forEach((q) =>
      openLibrary.hang({ titleSearch: q }),
    );
    const settled: number[] = [];

    const searches = Array.from({ length: SEARCHES }, (_, index) =>
      http
        .get('/v1/books/candidates')
        .query({ q: `search ${String(index)}` })
        .set('Authorization', authorization)
        .then((response) => {
          settled.push(response.status);
          return response;
        }),
    );
    await vi.waitFor(() => {
      expect(settled.filter((status) => status === 503)).toHaveLength(
        SEARCHES - MAX_RUNNING_TITLE_SEARCHES,
      );
    });
    const isbn = await http
      .get(`/v1/books/by-isbn/${MATILDA_ISBN}`)
      .set('Authorization', authorization);
    const responses = await Promise.all(searches);

    expect(isbn.status).toBe(200);
    expect((isbn.body as { title: string }).title).toBe('Matilda');
    expect(responses.map(({ body }) => (body as ProblemDetails).code)).toEqual(
      Array.from({ length: SEARCHES }, () => 'catalogue_source_unavailable'),
    );
    expect(openLibrary.requests.map(({ url }) => new URL(url).pathname)).toEqual([
      ...Array.from({ length: MAX_RUNNING_TITLE_SEARCHES }, () => '/search.json'),
      `/isbn/${MATILDA_ISBN}.json`,
      '/search.json',
    ]);
    expect(new URL(openLibrary.requests.at(-1)?.url ?? '').search).toBe(
      new URL(`https://openlibrary.org${searchPath(MATILDA_ISBN)}`).search,
    );
  });
});
