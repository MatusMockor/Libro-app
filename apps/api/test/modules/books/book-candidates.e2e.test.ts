import { describe, expect, vi } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import type { WorkFactoryMeta } from '../../../src/modules/books/factories/work.factory.js';
import { WorkEntity } from '../../../src/modules/books/persistence/work.entity.js';
import { OPEN_LIBRARY_FETCH } from '../../../src/modules/books/sources/open-library/open-library-fetch.js';
import { FindBookCandidatesService } from '../../../src/modules/books/application/find-book-candidates.service.js';
import { MAX_OPEN_LIBRARY_RESPONSE_BYTES } from '../../../src/modules/books/sources/open-library/open-library-client.js';
import {
  DEFAULT_LANGUAGE_CLAUSE,
  FakeOpenLibrary,
  type TitleSearchRoute,
} from '../../support/fake-open-library.js';
import { catalogueTotals } from './catalogue-snapshot.js';

vi.stubEnv('ISBN_LOOKUP_SOURCES', 'open_library');
vi.stubEnv('OPEN_LIBRARY_CONTACT', 'books@readmore.example.test');
vi.stubEnv('OPEN_LIBRARY_LOOKUP_TIMEOUT_MS', '300');

const { integrationTest } = await import('../../support/integration-test.js');

const openLibrary = new FakeOpenLibrary();

const HOBBIT_ISBN = '9780618134700';

interface CandidatesResponse {
  items: {
    isbn13: string;
    title: string;
    authors: { name: string }[];
    language: string;
    publishedYear: number | null;
  }[];
}

function searchDoc(
  workKey: string,
  title: string,
  edition: { isbn?: string[]; language?: string[]; publish_date?: string[]; title?: string },
  authors: string[] = ['J.R.R. Tolkien'],
): unknown {
  return {
    key: `/works/${workKey}`,
    title,
    author_name: authors,
    editions: { numFound: 1, docs: [edition] },
  };
}

const HOBBIT = searchDoc('OL27482W', 'The Hobbit', {
  title: 'The Hobbit',
  isbn: ['0618134700', HOBBIT_ISBN],
  language: ['eng'],
  publish_date: ['2002'],
});

function titleSearchRequests(fake: FakeOpenLibrary, q: string): readonly URL[] {
  return fake.requests
    .map(({ url }) => new URL(url))
    .filter(
      (url) =>
        url.pathname === '/search.json' &&
        url.searchParams.get('q') === `${q}${DEFAULT_LANGUAGE_CLAUSE}`,
    );
}

const test = integrationTest({
  configure: (builder) => builder.overrideProvider(OPEN_LIBRARY_FETCH).useValue(openLibrary.fetch),
})
  .extend('fakeOpenLibrary', ({}, { onCleanup }) => {
    openLibrary.reset();
    onCleanup(() => {
      openLibrary.reset();
    });

    return openLibrary;
  })
  .extend('works', ({ factories }) => factories.get<WorkEntity, WorkFactoryMeta>(WorkEntity))
  .extend('authorization', async ({ signIn }) => (await signIn()).authorization)
  .extend(
    'candidates',
    ({ http, authorization }) =>
      (q: string, limit?: number) =>
        http
          .get('/v1/books/candidates')
          .query(limit === undefined ? { q } : { q, limit })
          .set('Authorization', authorization),
  )
  .extend(
    'findByIsbn',
    ({ http, authorization }) =>
      (isbn: string) =>
        http.get(`/v1/books/by-isbn/${isbn}`).set('Authorization', authorization),
  );

describe('GET /v1/books/candidates', () => {
  test('answers Open Library books in a catalogue language without storing them', async ({
    candidates,
    dataSource,
    fakeOpenLibrary,
  }) => {
    fakeOpenLibrary.titleSearch('the hobbit', [
      HOBBIT,
      searchDoc('OL1W', 'Der Hobbit', { isbn: ['9783423715669'], language: ['ger'] }),
      searchDoc('OL2W', 'The Hobbit Companion', { language: ['eng'] }),
      { key: '/works/OL3W', title: 'No editions', author_name: ['Nobody'] },
      searchDoc(
        'OL4W',
        'Hobbit',
        { isbn: ['9788000012345', '9788055150147'], language: ['slo'], publish_date: ['May 2014'] },
        [],
      ),
    ]);

    const response = await candidates('  The   Hobbit ');

    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({
      items: [
        {
          isbn13: HOBBIT_ISBN,
          title: 'The Hobbit',
          authors: [{ name: 'J.R.R. Tolkien' }],
          language: 'en',
          publishedYear: 2002,
        },
        {
          isbn13: '9788055150147',
          title: 'Hobbit',
          authors: [],
          language: 'sk',
          publishedYear: 2014,
        },
      ],
    });
    expect(fakeOpenLibrary.requests).toHaveLength(1);
    const [request] = fakeOpenLibrary.requests;
    const url = new URL(request?.url ?? '');
    expect(url.origin + url.pathname).toBe('https://openlibrary.org/search.json');
    expect([...url.searchParams.keys()].sort()).toEqual(['fields', 'limit', 'q']);
    expect(url.searchParams.get('q')).toBe('the hobbit language:(slo OR slk OR cze OR ces OR eng)');
    expect(url.searchParams.get('fields')).toBe(
      'key,title,author_name,editions,editions.title,editions.isbn,editions.language,editions.publish_date',
    );
    expect(url.searchParams.get('limit')).toBe('20');
    expect(request?.userAgent).toBe('read-more (Libro Club book app) books@readmore.example.test');
    expect(request?.redirect).toBe('manual');
    expect(await catalogueTotals(dataSource)).toEqual({ works: 0, editions: 0, authors: 0 });
  });

  test('leaves out books whose ISBN is in the catalogue already', async ({
    candidates,
    fakeOpenLibrary,
    works,
  }) => {
    await works
      .setMeta({
        editions: [{ isbn13: HOBBIT_ISBN, language: 'en', title: null, publishedYear: null }],
      })
      .save();
    fakeOpenLibrary.titleSearch('hobbit in the catalogue', [HOBBIT]);

    const response = await candidates('hobbit in the catalogue');

    expect(response.status).toBe(200);
    expect((response.body as CandidatesResponse).items).toEqual([]);
  });

  test('stores a picked candidate through the ISBN lookup and then leaves its work out', async ({
    candidates,
    dataSource,
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    const otherEdition = searchDoc('OL27482W', 'The Hobbit', {
      isbn: ['9780547928227'],
      language: ['eng'],
    });
    fakeOpenLibrary
      .titleSearch('hobbit picked', [HOBBIT])
      .titleSearch('hobbit other edition', [otherEdition])
      .edition(HOBBIT_ISBN, {
        title: 'The Hobbit',
        isbn_13: [HOBBIT_ISBN],
        languages: [{ key: '/languages/eng' }],
        works: [{ key: '/works/OL27482W' }],
      })
      .answer(`/search.json?isbn=${HOBBIT_ISBN}&fields=key,title,author_name,author_key&limit=1`, {
        docs: [{ key: '/works/OL27482W', title: 'The Hobbit', author_name: ['J.R.R. Tolkien'] }],
      });

    const before = await candidates('hobbit picked');
    const picked = await findByIsbn((before.body as CandidatesResponse).items[0]?.isbn13 ?? '');
    const after = await candidates('hobbit picked');
    const otherAfter = await candidates('hobbit other edition');

    expect((before.body as CandidatesResponse).items.map(({ isbn13 }) => isbn13)).toEqual([
      HOBBIT_ISBN,
    ]);
    expect(picked.status).toBe(200);
    expect((after.body as CandidatesResponse).items).toEqual([]);
    expect((otherAfter.body as CandidatesResponse).items).toEqual([]);
    expect(titleSearchRequests(fakeOpenLibrary, 'hobbit picked')).toHaveLength(1);
    expect(await catalogueTotals(dataSource)).toEqual({ works: 1, editions: 1, authors: 1 });
  });

  test('answers each book once and at most limit books', async ({
    candidates,
    fakeOpenLibrary,
  }) => {
    fakeOpenLibrary.titleSearch('many hobbits', [
      HOBBIT,
      searchDoc('OL27482W', 'The Hobbit again', { isbn: ['9780547928227'], language: ['eng'] }),
      searchDoc('OL9W', 'Same ISBN', { isbn: [HOBBIT_ISBN], language: ['eng'] }),
      searchDoc('OL10W', 'First', { isbn: ['9780140328721'], language: ['eng'] }),
      searchDoc('OL11W', 'Second', { isbn: ['9780141311357'], language: ['eng'] }),
    ]);

    const response = await candidates('many hobbits', 2);

    expect((response.body as CandidatesResponse).items.map(({ title }) => title)).toEqual([
      'The Hobbit',
      'First',
    ]);
  });

  test('shares one Open Library request between concurrent identical searches', async ({
    app,
    candidates,
    fakeOpenLibrary,
  }) => {
    fakeOpenLibrary.titleSearch('shared hobbit', [HOBBIT]);
    const searches = vi.spyOn(app.get(FindBookCandidatesService), 'find');
    const release = fakeOpenLibrary.hold();

    const first = candidates('shared hobbit').then((response) => response);
    await vi.waitFor(() => {
      expect(fakeOpenLibrary.requests).toHaveLength(1);
    });
    const second = candidates('Shared  Hobbit').then((response) => response);
    await vi.waitFor(() => {
      expect(searches).toHaveBeenCalledTimes(2);
    });
    release();
    const responses = await Promise.all([first, second]);
    searches.mockRestore();

    expect(responses.map(({ status }) => status)).toEqual([200, 200]);
    expect(fakeOpenLibrary.requests).toHaveLength(1);
  });

  test('escapes query syntax so the words are searched literally', async ({
    candidates,
    fakeOpenLibrary,
  }) => {
    fakeOpenLibrary.titleSearch('title\\:hobbit \\(1937\\) \\-there \\&\\& back\\?', [HOBBIT]);

    const response = await candidates('title:hobbit (1937) -there && back?');

    expect(response.status).toBe(200);
    expect(fakeOpenLibrary.requests.map(({ url }) => new URL(url).searchParams.get('q'))).toEqual([
      'title\\:hobbit \\(1937\\) \\-there \\&\\& back\\? language:(slo OR slk OR cze OR ces OR eng)',
    ]);
  });

  test('escapes every query operator character', async ({ candidates, fakeOpenLibrary }) => {
    const operators = '+ - && || ! ( ) { } [ ] ^ " ~ * ? : \\ /';

    await candidates(`hobbit ${operators}`);

    expect(fakeOpenLibrary.requests.map(({ url }) => new URL(url).searchParams.get('q'))).toEqual([
      'hobbit \\+ \\- \\&\\& \\|\\| \\! \\( \\) \\{ \\} \\[ \\] \\^ \\" \\~ \\* \\? \\: \\\\ \\/ language:(slo OR slk OR cze OR ces OR eng)',
    ]);
  });

  test.for<[string, (fake: FakeOpenLibrary, route: TitleSearchRoute) => FakeOpenLibrary]>([
    ['fails', (fake, route) => fake.answer(route, { error: 'busy' }, 503)],
    ['answers 404', (fake, route) => fake.answer(route, { error: 'notfound' }, 404)],
    ['cannot be reached', (fake, route) => fake.failNetwork(route)],
    ['does not answer in time', (fake, route) => fake.hang(route)],
    ['answers an unexpected body', (fake, route) => fake.answer(route, [])],
    [
      'answers a body over the size limit',
      (fake, route) =>
        fake.answerRaw(
          route,
          JSON.stringify({ docs: [], padding: 'x'.repeat(MAX_OPEN_LIBRARY_RESPONSE_BYTES) }),
        ),
    ],
  ])(
    'answers 503 catalogue_source_unavailable when Open Library %s, while local search still answers',
    async ([situation, arrange], { candidates, fakeOpenLibrary, http, authorization }) => {
      const query = `broken ${situation}`;
      arrange(fakeOpenLibrary, { titleSearch: query });

      const response = await candidates(query);
      const local = await http
        .get('/v1/books')
        .query({ q: query })
        .set('Authorization', authorization);

      expect(response.status).toBe(503);
      expect(response.headers['retry-after']).toBe('60');
      expect((response.body as ProblemDetails).code).toBe('catalogue_source_unavailable');
      expect(local.status).toBe(200);
    },
  );

  test('asks Open Library again after a failure', async ({ candidates, fakeOpenLibrary }) => {
    fakeOpenLibrary.failNetwork({ titleSearch: 'flaky hobbit' });
    const failed = await candidates('flaky hobbit');
    fakeOpenLibrary.titleSearch('flaky hobbit', [HOBBIT]);

    const response = await candidates('flaky hobbit');

    expect(failed.status).toBe(503);
    expect(response.status).toBe(200);
    expect((response.body as CandidatesResponse).items).toHaveLength(1);
  });

  test('asks Open Library again after it answered 404 to a search', async ({
    candidates,
    fakeOpenLibrary,
  }) => {
    fakeOpenLibrary.answer({ titleSearch: 'missing hobbit' }, { error: 'notfound' }, 404);
    const failed = await candidates('missing hobbit');
    fakeOpenLibrary.titleSearch('missing hobbit', [HOBBIT]);

    const response = await candidates('missing hobbit');

    expect(failed.status).toBe(503);
    expect(response.status).toBe(200);
    expect((response.body as CandidatesResponse).items).toHaveLength(1);
    expect(titleSearchRequests(fakeOpenLibrary, 'missing hobbit')).toHaveLength(2);
  });

  test.for<[Record<string, string>, string]>([
    [{ q: 'a' }, 'q'],
    [{ q: 'hobbit', limit: '21' }, 'limit'],
  ])('answers 400 validation_failed for %j', async ([query, path], { http, authorization }) => {
    const response = await http
      .get('/v1/books/candidates')
      .query(query)
      .set('Authorization', authorization);

    expect(response.status).toBe(400);
    expect((response.body as ProblemDetails).code).toBe('validation_failed');
    expect((response.body as ProblemDetails).errors?.map((error) => error.path)).toEqual([path]);
  });

  test('requires authentication', async ({ http }) => {
    const response = await http.get('/v1/books/candidates').query({ q: 'hobbit' });

    expect(response.status).toBe(401);
  });
});
