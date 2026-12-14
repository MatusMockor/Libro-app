import { describe, expect, vi } from 'vitest';
import { OPEN_LIBRARY_FETCH } from '../../../src/modules/books/sources/open-library/open-library-fetch.js';
import { FakeOpenLibrary } from '../../support/fake-open-library.js';

vi.stubEnv('ISBN_LOOKUP_SOURCES', 'open_library');
vi.stubEnv('OPEN_LIBRARY_CONTACT', 'books@readmore.example.test');
vi.stubEnv('CATALOGUE_LANGUAGES', 'fr,de');

const { integrationTest } = await import('../../support/integration-test.js');

const openLibrary = new FakeOpenLibrary(' language:(fre OR fra OR ger OR deu)');

const test = integrationTest({
  configure: (builder) => builder.overrideProvider(OPEN_LIBRARY_FETCH).useValue(openLibrary.fetch),
});

describe('GET /v1/books/candidates with configured catalogue languages', () => {
  test('asks Open Library only for editions in those languages and answers the selected one', async ({
    http,
    signIn,
  }) => {
    const { authorization } = await signIn();
    openLibrary.titleSearch('le petit prince \\(poche\\)', [
      {
        key: '/works/OL45883W',
        title: 'Le Petit Prince',
        author_name: ['Antoine de Saint-Exupéry'],
        editions: {
          numFound: 1,
          docs: [
            {
              title: 'Le Petit Prince',
              isbn: ['9782070612758'],
              language: ['fre'],
              publish_date: ['2007'],
            },
          ],
        },
      },
    ]);

    const response = await http
      .get('/v1/books/candidates')
      .query({ q: 'Le petit prince (poche)' })
      .set('Authorization', authorization);

    expect(response.status).toBe(200);
    expect(response.body).toStrictEqual({
      items: [
        {
          isbn13: '9782070612758',
          title: 'Le Petit Prince',
          authors: [{ name: 'Antoine de Saint-Exupéry' }],
          language: 'fr',
          publishedYear: 2007,
        },
      ],
    });
    expect(openLibrary.requests.map(({ url }) => new URL(url).searchParams.get('q'))).toEqual([
      'le petit prince \\(poche\\) language:(fre OR fra OR ger OR deu)',
    ]);
  });
});
