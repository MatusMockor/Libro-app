import { describe, expect, vi } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import type { WorkFactoryMeta } from '../../../src/modules/books/factories/work.factory.js';
import { WorkEntity } from '../../../src/modules/books/persistence/work.entity.js';
import { OPEN_LIBRARY_FETCH } from '../../../src/modules/books/sources/open-library/open-library-fetch.js';
import { FakeOpenLibrary, searchPath } from '../../support/fake-open-library.js';
import { ANY_UUID } from '../../support/matchers.js';
import { catalogueTotals, catalogueWorks } from './catalogue-snapshot.js';

vi.stubEnv('ISBN_LOOKUP_SOURCES', 'open_library');
vi.stubEnv('OPEN_LIBRARY_CONTACT', 'books@readmore.example.test');
vi.stubEnv('OPEN_LIBRARY_LOOKUP_TIMEOUT_MS', '300');

const { integrationTest } = await import('../../support/integration-test.js');

const openLibrary = new FakeOpenLibrary();

const FANTASTIC_MR_FOX = '9780140328721';

const FOX_EDITION = {
  title: 'Fantastic Mr. Fox',
  publish_date: 'October 1, 1988',
  isbn_13: [FANTASTIC_MR_FOX],
  isbn_10: ['0140328726'],
  languages: [{ key: '/languages/eng' }],
  works: [{ key: '/works/OL45804W' }],
};

const FOX_WORK = {
  key: '/works/OL45804W',
  title: 'Fantastic Mr Fox',
  author_name: ['Roald Dahl'],
  author_key: ['OL34184A'],
};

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
  .extend('findByIsbn', ({ http, signIn }) => async (isbn: string) => {
    const { authorization } = await signIn();

    return http
      .get(`/v1/books/by-isbn/${encodeURIComponent(isbn)}`)
      .set('Authorization', authorization);
  });

describe('GET /v1/books/by-isbn/:isbn', () => {
  test('answers a book of the catalogue without asking any source', async ({
    fakeOpenLibrary,
    findByIsbn,
    works,
  }) => {
    const work = await works
      .setMeta({
        title: 'Fantastic Mr Fox',
        authors: ['Roald Dahl'],
        editions: [{ isbn13: FANTASTIC_MR_FOX, language: 'en', title: null, publishedYear: 1970 }],
      })
      .save();

    const response = await findByIsbn('0-14-032872-6');

    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({
      id: work.id,
      title: 'Fantastic Mr Fox',
      authors: [{ id: ANY_UUID, name: 'Roald Dahl' }],
      editions: [
        {
          id: ANY_UUID,
          isbn13: FANTASTIC_MR_FOX,
          language: 'en',
          title: null,
          publishedYear: 1970,
        },
      ],
    });
    expect(fakeOpenLibrary.requests).toEqual([]);
  });

  test('fetches a missing book from Open Library, stores it and answers it', async ({
    dataSource,
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    fakeOpenLibrary.edition(FANTASTIC_MR_FOX, FOX_EDITION).work(FANTASTIC_MR_FOX, [FOX_WORK]);

    const response = await findByIsbn(FANTASTIC_MR_FOX);
    const again = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({
      id: ANY_UUID,
      title: 'Fantastic Mr Fox',
      authors: [{ id: ANY_UUID, name: 'Roald Dahl' }],
      editions: [
        {
          id: ANY_UUID,
          isbn13: FANTASTIC_MR_FOX,
          language: 'en',
          title: 'Fantastic Mr. Fox',
          publishedYear: 1988,
        },
      ],
    });
    expect(again.body).toStrictEqual(response.body);
    expect(fakeOpenLibrary.requests.map(({ url }) => url)).toEqual([
      `https://openlibrary.org/isbn/${FANTASTIC_MR_FOX}.json`,
      `https://openlibrary.org${searchPath(FANTASTIC_MR_FOX)}`,
    ]);
    expect(
      fakeOpenLibrary.requests.map(({ userAgent, redirect }) => ({ userAgent, redirect })),
    ).toEqual([
      {
        userAgent: 'read-more (Libro Club book app) books@readmore.example.test',
        redirect: 'manual',
      },
      {
        userAgent: 'read-more (Libro Club book app) books@readmore.example.test',
        redirect: 'manual',
      },
    ]);
    expect(await catalogueTotals(dataSource)).toEqual({ works: 1, editions: 1, authors: 1 });
  });

  test('adds another edition of a work fetched before to that work and reuses its author', async ({
    dataSource,
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    const otherIsbn = '9780141311357';
    fakeOpenLibrary
      .edition(FANTASTIC_MR_FOX, FOX_EDITION)
      .work(FANTASTIC_MR_FOX, [FOX_WORK])
      .edition(otherIsbn, {
        title: 'Fantastic Mr Fox',
        publish_date: '2001',
        isbn_13: [otherIsbn],
        languages: [{ key: '/languages/eng' }],
        works: [{ key: '/works/OL45804W' }],
      })
      .work(otherIsbn, [FOX_WORK]);

    const first = await findByIsbn(FANTASTIC_MR_FOX);
    const second = await findByIsbn(otherIsbn);

    expect(second.status).toBe(200);
    const secondBook = second.body as { id: string; editions: { isbn13: string }[] };
    expect(secondBook.id).toBe((first.body as { id: string }).id);
    expect(secondBook.editions.map(({ isbn13 }) => isbn13).toSorted()).toEqual([
      FANTASTIC_MR_FOX,
      otherIsbn,
    ]);
    expect(await catalogueTotals(dataSource)).toEqual({ works: 1, editions: 2, authors: 1 });
  });

  test('answers 404 book_not_found when no source knows the ISBN', async ({
    dataSource,
    findByIsbn,
  }) => {
    const response = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(404);
    expect(response.body).toStrictEqual({
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: `No book with ISBN ${FANTASTIC_MR_FOX} is in the catalogue or its sources.`,
      instance: `/v1/books/by-isbn/${FANTASTIC_MR_FOX}`,
      code: 'book_not_found',
    });
    expect(await catalogueTotals(dataSource)).toEqual({ works: 0, editions: 0, authors: 0 });
  });

  test('answers 404 and stores nothing for an edition in a language the catalogue does not keep', async ({
    dataSource,
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    fakeOpenLibrary
      .edition(FANTASTIC_MR_FOX, { ...FOX_EDITION, languages: [{ key: '/languages/ger' }] })
      .work(FANTASTIC_MR_FOX, [FOX_WORK]);

    const response = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(404);
    expect((response.body as ProblemDetails).code).toBe('book_not_found');
    expect(await catalogueTotals(dataSource)).toEqual({ works: 0, editions: 0, authors: 0 });
  });

  test('answers 503 catalogue_source_unavailable when Open Library fails, and stores nothing', async ({
    dataSource,
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    fakeOpenLibrary.edition(FANTASTIC_MR_FOX, { error: 'busy' }, 503);

    const response = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(503);
    expect(response.headers['retry-after']).toBe('60');
    expect((response.body as ProblemDetails).code).toBe('catalogue_source_unavailable');
    expect(await catalogueTotals(dataSource)).toEqual({ works: 0, editions: 0, authors: 0 });
  });

  test('answers 503 catalogue_source_unavailable when Open Library cannot be reached', async ({
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    fakeOpenLibrary.failNetwork(`/isbn/${FANTASTIC_MR_FOX}.json`);

    const response = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(503);
    expect((response.body as ProblemDetails).code).toBe('catalogue_source_unavailable');
  });

  test('stores nothing for an edition that does not list the requested ISBN', async ({
    dataSource,
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    fakeOpenLibrary
      .edition(FANTASTIC_MR_FOX, { ...FOX_EDITION, isbn_13: ['9780141311357'], isbn_10: [] })
      .work(FANTASTIC_MR_FOX, [FOX_WORK]);

    const response = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(404);
    expect(await catalogueTotals(dataSource)).toEqual({ works: 0, editions: 0, authors: 0 });
  });

  test('uses search metadata only for the work of the edition', async ({
    dataSource,
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    fakeOpenLibrary.edition(FANTASTIC_MR_FOX, FOX_EDITION).work(FANTASTIC_MR_FOX, [
      {
        key: '/works/OL99999W',
        title: 'The Twits',
        author_name: ['Somebody Else'],
        author_key: ['OL1A'],
      },
    ]);

    const response = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ title: 'Fantastic Mr. Fox', authors: [] });
    expect(await catalogueTotals(dataSource)).toEqual({ works: 1, editions: 1, authors: 0 });
  });

  test('stores Open Library ids without their path prefixes', async ({
    dataSource,
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    const otherIsbn = '9780141311357';
    fakeOpenLibrary
      .edition(FANTASTIC_MR_FOX, FOX_EDITION)
      .work(FANTASTIC_MR_FOX, [FOX_WORK])
      .edition(otherIsbn, {
        title: 'Fantastic Mr Fox',
        isbn_13: [otherIsbn],
        languages: [{ key: '/languages/eng' }],
        works: [{ key: 'OL45804W' }],
      })
      .work(otherIsbn, [{ ...FOX_WORK, key: 'OL45804W', author_key: ['/authors/OL34184A'] }]);

    await findByIsbn(FANTASTIC_MR_FOX);
    await findByIsbn(otherIsbn);

    expect(
      await dataSource.query<{ source: string; external_id: string }[]>(
        `SELECT source, external_id FROM books.work_sources
         UNION ALL SELECT source, external_id FROM books.author_sources ORDER BY external_id`,
      ),
    ).toEqual([
      { source: 'open_library', external_id: 'OL34184A' },
      { source: 'open_library', external_id: 'OL45804W' },
    ]);
    expect(await catalogueTotals(dataSource)).toEqual({ works: 1, editions: 2, authors: 1 });
  });

  test('cuts a long title without splitting a character outside the basic plane', async ({
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    const longTitle = `${'x'.repeat(499)}😀 and more`;
    fakeOpenLibrary
      .edition(FANTASTIC_MR_FOX, { ...FOX_EDITION, title: longTitle })
      .work(FANTASTIC_MR_FOX, [{ ...FOX_WORK, title: `${'w'.repeat(499)}😀 and more` }]);

    const response = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      title: `${'w'.repeat(499)}😀`,
      editions: [{ title: `${'x'.repeat(499)}😀` }],
    });
  });

  test('keeps two credits of the same name without an author id apart', async ({
    dataSource,
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    fakeOpenLibrary
      .edition(FANTASTIC_MR_FOX, FOX_EDITION)
      .work(FANTASTIC_MR_FOX, [
        { ...FOX_WORK, author_name: ['Ján Novák', 'Ján Novák'], author_key: [] },
      ]);

    const response = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      authors: [{ name: 'Ján Novák' }, { name: 'Ján Novák' }],
    });
    expect(await catalogueTotals(dataSource)).toEqual({ works: 1, editions: 1, authors: 2 });
  });

  test('answers 409 catalogue_write_conflict when the ISBN keeps being added concurrently', async ({
    dataSource,
    fakeOpenLibrary,
    findByIsbn,
    onTestFinished,
  }) => {
    await dataSource.query(`
      CREATE FUNCTION books.test_concurrent_isbn() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE unique_violation USING CONSTRAINT = 'editions_isbn13_key';
      END $$`);
    await dataSource.query(
      'CREATE TRIGGER test_concurrent_isbn BEFORE INSERT ON books.editions FOR EACH ROW EXECUTE FUNCTION books.test_concurrent_isbn()',
    );
    onTestFinished(async () => {
      await dataSource.query('DROP TRIGGER test_concurrent_isbn ON books.editions');
      await dataSource.query('DROP FUNCTION books.test_concurrent_isbn()');
    });
    fakeOpenLibrary.edition(FANTASTIC_MR_FOX, FOX_EDITION).work(FANTASTIC_MR_FOX, [FOX_WORK]);

    const response = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ code: 'catalogue_write_conflict' });
    expect(await catalogueTotals(dataSource)).toEqual({ works: 0, editions: 0, authors: 0 });
  });

  test('follows a redirect within Open Library', async ({ fakeOpenLibrary, findByIsbn }) => {
    fakeOpenLibrary
      .redirect(`/isbn/${FANTASTIC_MR_FOX}.json`, '/books/OL7353617M.json')
      .answer('/books/OL7353617M.json', FOX_EDITION)
      .work(FANTASTIC_MR_FOX, [FOX_WORK]);

    const response = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(200);
    expect(fakeOpenLibrary.requests.map(({ url }) => url)).toEqual([
      `https://openlibrary.org/isbn/${FANTASTIC_MR_FOX}.json`,
      'https://openlibrary.org/books/OL7353617M.json',
      `https://openlibrary.org${searchPath(FANTASTIC_MR_FOX)}`,
    ]);
  });

  test.for([
    { target: 'another host', location: 'https://books.example.test/isbn.json' },
    { target: 'plain http', location: 'http://openlibrary.org/books/OL7353617M.json' },
  ])(
    'answers 503 and never follows a redirect to $target',
    async ({ location }, { fakeOpenLibrary, findByIsbn }) => {
      fakeOpenLibrary.redirect(`/isbn/${FANTASTIC_MR_FOX}.json`, location);

      const response = await findByIsbn(FANTASTIC_MR_FOX);

      expect(response.status).toBe(503);
      expect((response.body as ProblemDetails).code).toBe('catalogue_source_unavailable');
      expect(fakeOpenLibrary.requests).toHaveLength(1);
    },
  );

  test('answers 503 catalogue_source_unavailable when Open Library limits the rate', async ({
    dataSource,
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    fakeOpenLibrary.edition(FANTASTIC_MR_FOX, { error: 'slow down' }, 429);

    const response = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(503);
    expect(response.headers['retry-after']).toBe('60');
    expect((response.body as ProblemDetails).code).toBe('catalogue_source_unavailable');
    expect(await catalogueTotals(dataSource)).toEqual({ works: 0, editions: 0, authors: 0 });
  });

  test('answers 503 catalogue_source_unavailable when the lookup passes its deadline', async ({
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    fakeOpenLibrary.edition(FANTASTIC_MR_FOX, FOX_EDITION).hang(searchPath(FANTASTIC_MR_FOX));

    const response = await findByIsbn(FANTASTIC_MR_FOX);

    expect(response.status).toBe(503);
    expect((response.body as ProblemDetails).code).toBe('catalogue_source_unavailable');
  });

  test('asks Open Library once for concurrent lookups of one ISBN', async ({
    dataSource,
    fakeOpenLibrary,
    http,
    signIn,
  }) => {
    fakeOpenLibrary.edition(FANTASTIC_MR_FOX, FOX_EDITION).work(FANTASTIC_MR_FOX, [FOX_WORK]);
    const { authorization } = await signIn();
    const release = fakeOpenLibrary.hold();

    const responses = Promise.all(
      [1, 2, 3].map(() =>
        http.get(`/v1/books/by-isbn/${FANTASTIC_MR_FOX}`).set('Authorization', authorization),
      ),
    );
    await vi.waitFor(() => {
      expect(fakeOpenLibrary.requests).toHaveLength(1);
    });
    release();

    expect((await responses).map(({ status }) => status)).toEqual([200, 200, 200]);
    expect(fakeOpenLibrary.requests).toHaveLength(2);
    expect(await catalogueWorks(dataSource)).toHaveLength(1);
  });

  test('answers 400 validation_failed for a value that is no valid ISBN', async ({
    fakeOpenLibrary,
    findByIsbn,
  }) => {
    const responses = await Promise.all(
      ['9780140328722', '0140328725', 'not-an-isbn', '1234'].map((isbn) => findByIsbn(isbn)),
    );

    expect(responses.map(({ status }) => status)).toEqual([400, 400, 400, 400]);
    expect(
      responses.map(({ body }) => (body as ProblemDetails).errors?.map(({ path }) => path)),
    ).toEqual([['isbn'], ['isbn'], ['isbn'], ['isbn']]);
    expect(fakeOpenLibrary.requests).toEqual([]);
  });
});
