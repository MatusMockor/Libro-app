import { describe, expect, vi } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import type { WorkFactoryMeta } from '../../../src/modules/books/factories/work.factory.js';
import { WorkEntity } from '../../../src/modules/books/persistence/work.entity.js';

vi.stubEnv('ISBN_LOOKUP_SOURCES', ' , ');

const { integrationTest } = await import('../../support/integration-test.js');

const ISBN = '9780140328721';

const test = integrationTest()
  .extend('works', ({ factories }) => factories.get<WorkEntity, WorkFactoryMeta>(WorkEntity))
  .extend('findByIsbn', ({ http, signIn }) => async (isbn: string) => {
    const { authorization } = await signIn();

    return http.get(`/v1/books/by-isbn/${isbn}`).set('Authorization', authorization);
  });

describe('GET /v1/books/by-isbn/:isbn without catalogue sources', () => {
  test('still answers a book of the catalogue', async ({ findByIsbn, works }) => {
    await works
      .setMeta({ editions: [{ isbn13: ISBN, language: 'en', title: null, publishedYear: null }] })
      .save();

    const response = await findByIsbn(ISBN);

    expect(response.status).toBe(200);
  });

  test('answers 503 no_active_catalogue_sources for a missing book', async ({ findByIsbn }) => {
    const response = await findByIsbn(ISBN);

    expect(response.status).toBe(503);
    expect((response.body as ProblemDetails).code).toBe('no_active_catalogue_sources');
  });
});

describe('GET /v1/books/candidates without catalogue sources', () => {
  test('answers 503 no_active_catalogue_sources', async ({ http, signIn }) => {
    const { authorization } = await signIn();

    const response = await http
      .get('/v1/books/candidates')
      .query({ q: 'hobbit' })
      .set('Authorization', authorization);

    expect(response.status).toBe(503);
    expect((response.body as ProblemDetails).code).toBe('no_active_catalogue_sources');
  });
});
