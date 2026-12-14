import { describe, expect, vi } from 'vitest';
import type { ProblemDetails } from '../../../src/http/problem-details/problem-details.schema.js';
import { OPEN_LIBRARY_FETCH } from '../../../src/modules/books/sources/open-library/open-library-fetch.js';
import { FakeOpenLibrary } from '../../support/fake-open-library.js';

vi.stubEnv('ISBN_LOOKUP_SOURCES', 'open_library');
vi.stubEnv('OPEN_LIBRARY_CONTACT', 'books@readmore.example.test');
vi.stubEnv('OPEN_LIBRARY_LOOKUP_TIMEOUT_MS', '300');
vi.stubEnv('OPEN_LIBRARY_MIN_REQUEST_INTERVAL_MS', '3600000');

const { integrationTest } = await import('../../support/integration-test.js');

const openLibrary = new FakeOpenLibrary();

const test = integrationTest({
  configure: (builder) => builder.overrideProvider(OPEN_LIBRARY_FETCH).useValue(openLibrary.fetch),
});

describe('GET /v1/books/candidates while Open Library requests are paced', () => {
  test('answers 503 once the shared pacer keeps it waiting past the deadline, and local search still answers', async ({
    http,
    signIn,
  }) => {
    const { authorization } = await signIn();
    openLibrary.titleSearch('first search', []);

    const first = await http
      .get('/v1/books/candidates')
      .query({ q: 'first search' })
      .set('Authorization', authorization);
    const isbn = await http
      .get('/v1/books/by-isbn/9780140328721')
      .set('Authorization', authorization);
    const second = await http
      .get('/v1/books/candidates')
      .query({ q: 'second search' })
      .set('Authorization', authorization);
    const local = await http
      .get('/v1/books')
      .query({ q: 'second search' })
      .set('Authorization', authorization);

    expect(first.status).toBe(200);
    expect((isbn.body as ProblemDetails).code).toBe('catalogue_source_unavailable');
    expect(second.status).toBe(503);
    expect((second.body as ProblemDetails).code).toBe('catalogue_source_unavailable');
    expect(local.status).toBe(200);
    expect(openLibrary.requests).toHaveLength(1);
  });
});
