import { describe, expect } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import type { WorkFactoryMeta } from '../../../src/modules/books/factories/work.factory.js';
import { WorkEntity } from '../../../src/modules/books/persistence/work.entity.js';
import { OPEN_LIBRARY_FETCH } from '../../../src/modules/books/sources/open-library/open-library-fetch.js';
import { FakeOpenLibrary, searchPath } from '../../support/fake-open-library.js';
import { integrationTest } from '../../support/integration-test.js';
import { ANY_UUID } from '../../support/matchers.js';
import { catalogueTotals } from './catalogue-snapshot.js';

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
      fakeOpenLibrary.requests.every(({ userAgent }) => userAgent?.startsWith('read-more')),
    ).toBe(true);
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
