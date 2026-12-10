import { describe, expect } from 'vitest';
import { syntheticIsbn13 } from '../../../src/modules/books/factories/synthetic-isbn13.js';
import type { WorkFactoryMeta } from '../../../src/modules/books/factories/work.factory.js';
import {
  CATALOGUE_IMPORTER,
  DEFAULT_CATALOGUE_LANGUAGES,
  type CatalogueImporter,
  type CatalogueImportOptions,
} from '../../../src/modules/books/index.js';
import { CatalogueImportEntity } from '../../../src/modules/books/persistence/catalogue-import.entity.js';
import { WorkEntity } from '../../../src/modules/books/persistence/work.entity.js';
import { test as base } from '../../support/integration-test.js';
import { catalogueTotals, catalogueWorks } from './catalogue-snapshot.js';
import { DumpDirectory, type MarcBook } from './marc-dump.js';

const test = base
  .extend('importer', { scope: 'file' }, ({ app }) =>
    app.get<CatalogueImporter>(CATALOGUE_IMPORTER),
  )
  .extend('dumps', async ({}, { onCleanup }) => {
    const dumps = await DumpDirectory.create();
    onCleanup(() => dumps.remove());

    return dumps;
  })
  .extend('works', ({ factories }) => factories.get<WorkEntity, WorkFactoryMeta>(WorkEntity))
  .extend(
    'runImport',
    ({ importer }) =>
      (input: string, options: Partial<CatalogueImportOptions> = {}) =>
        importer.import({
          source: 'nkp_cnb',
          input,
          languages: DEFAULT_CATALOGUE_LANGUAGES,
          restart: false,
          ...options,
        }),
  );

const KARIKA: MarcBook = {
  title: 'Strach',
  isbns: [
    `${syntheticIsbn13(1).slice(0, 4)}-${syntheticIsbn13(1).slice(4)} (viaz.)`,
    syntheticIsbn13(2),
  ],
  language: 'slo',
  year: '2014',
  author: { name: 'Karika, Jozef,', authorityId: 'jx20050401008' },
};

const DAN: MarcBook = {
  title: 'Nevieš dňa, nevieš hodiny',
  isbns: [syntheticIsbn13(3)],
  language: 'slo',
  year: '2019',
  author: { name: 'Dán, Dominik,', authorityId: 'jn20000401234' },
  translators: [{ name: 'Prekladateľ, Peter,' }],
};

const DAN_AGAIN: MarcBook = {
  title: 'Popol všetkých zarovná',
  isbns: [syntheticIsbn13(4)],
  language: 'cze',
  year: '2012',
  author: { name: 'Dán, Dominik,', authorityId: 'jn20000401234' },
};

const ENGLISH: MarcBook = {
  title: 'Good Omens',
  subtitle: 'the nice and accurate prophecies',
  isbns: ['0-14-032872-6'],
  language: 'eng',
  year: '1990',
  author: { name: 'Pratchett, Terry,' },
  coAuthors: [{ name: 'Gaiman, Neil,' }],
};

const REJECTED: readonly MarcBook[] = [
  { title: 'Die Verwandlung', isbns: [syntheticIsbn13(10)], language: 'ger' },
  { title: 'Bez ISBN', isbns: ['nepredajné'], language: 'slo' },
  { title: 'Audiokniha', isbns: [syntheticIsbn13(11)], leaderType: 'im' },
  { title: 'Braillovo písmo', isbns: [syntheticIsbn13(12)], physicalForm: 'f' },
  { title: 'Hovorené slovo', isbns: [syntheticIsbn13(13)], contentType: 'spw' },
  { title: 'Časopis', isbns: [syntheticIsbn13(14)], leaderType: 'as' },
];

const MALFORMED: MarcBook = { isbns: [syntheticIsbn13(15)], language: 'slo' };

describe('books catalogue import from an NKP MARC21 dump', () => {
  test('imports Slovak, Czech and English text monographs with an ISBN and skips the rest', async ({
    dataSource,
    dumps,
    runImport,
  }) => {
    const input = await dumps.xml('cnb.xml', [
      KARIKA,
      DAN,
      ...REJECTED,
      MALFORMED,
      DAN_AGAIN,
      ENGLISH,
    ]);

    const report = await runImport(input);

    expect(report).toEqual({
      resumedFrom: 0,
      position: 11,
      counts: {
        recordsRead: 11,
        worksCreated: 4,
        worksMerged: 0,
        recordsExisting: 0,
        recordsFiltered: 6,
        recordsMalformed: 1,
      },
    });
    expect(await catalogueWorks(dataSource)).toEqual([
      {
        title: 'Good Omens: the nice and accurate prophecies',
        authors: ['Terry Pratchett', 'Neil Gaiman'],
        editions: [{ isbn13: '9780140328721', language: 'en', publishedYear: 1990 }],
      },
      {
        title: 'Nevieš dňa, nevieš hodiny',
        authors: ['Dominik Dán'],
        editions: [{ isbn13: syntheticIsbn13(3), language: 'sk', publishedYear: 2019 }],
      },
      {
        title: 'Popol všetkých zarovná',
        authors: ['Dominik Dán'],
        editions: [{ isbn13: syntheticIsbn13(4), language: 'cs', publishedYear: 2012 }],
      },
      {
        title: 'Strach',
        authors: ['Jozef Karika'],
        editions: [
          { isbn13: syntheticIsbn13(1), language: 'sk', publishedYear: 2014 },
          { isbn13: syntheticIsbn13(2), language: 'sk', publishedYear: 2014 },
        ],
      },
    ]);
    expect(await catalogueTotals(dataSource)).toEqual({ works: 4, editions: 5, authors: 4 });
  });

  test('running the import twice in a row adds no duplicates', async ({
    dataSource,
    dumps,
    runImport,
  }) => {
    const input = await dumps.gzip('cnb.xml.gz', [KARIKA, DAN, DAN_AGAIN, ENGLISH]);
    await runImport(input);
    const afterFirst = await catalogueWorks(dataSource);

    const second = await runImport(input);

    expect(second.counts).toEqual({
      recordsRead: 4,
      worksCreated: 0,
      worksMerged: 0,
      recordsExisting: 4,
      recordsFiltered: 0,
      recordsMalformed: 0,
    });
    expect(await catalogueWorks(dataSource)).toEqual(afterFirst);
    expect(await catalogueTotals(dataSource)).toEqual({ works: 4, editions: 5, authors: 4 });
  });

  test('adds a new ISBN of a record to the work that already has another of its ISBNs', async ({
    dataSource,
    dumps,
    runImport,
    works,
  }) => {
    await works
      .setMeta({
        title: 'Strach',
        authors: ['Jozef Karika'],
        editions: [
          { isbn13: syntheticIsbn13(1), language: 'sk', title: null, publishedYear: 2014 },
        ],
      })
      .save();
    const input = await dumps.xml('cnb.xml', [KARIKA]);

    const report = await runImport(input);

    expect(report.counts).toMatchObject({ worksCreated: 0, worksMerged: 1 });
    expect(await catalogueWorks(dataSource)).toEqual([
      {
        title: 'Strach',
        authors: ['Jozef Karika'],
        editions: [
          { isbn13: syntheticIsbn13(1), language: 'sk', publishedYear: 2014 },
          { isbn13: syntheticIsbn13(2), language: 'sk', publishedYear: 2014 },
        ],
      },
    ]);
  });

  test('imports only the languages asked for', async ({ dataSource, dumps, runImport }) => {
    const input = await dumps.xml('cnb.xml', [KARIKA, DAN_AGAIN, ENGLISH]);

    const report = await runImport(input, { languages: ['cs'] });

    expect(report.counts).toMatchObject({ worksCreated: 1, recordsFiltered: 2 });
    expect((await catalogueWorks(dataSource)).map(({ title }) => title)).toEqual([
      'Popol všetkých zarovná',
    ]);
  });

  test('an interrupted import keeps its checkpoint and the next run resumes it', async ({
    dataSource,
    dumps,
    runImport,
  }) => {
    const books = [KARIKA, DAN, DAN_AGAIN, ENGLISH];
    const input = await dumps.gzipWithoutTrailer('cnb.xml.gz', books);
    await expect(runImport(input)).rejects.toThrow();
    const interrupted = await dataSource.getRepository(CatalogueImportEntity).findBy({ input });
    expect(interrupted.map(({ status, position }) => ({ status, position }))).toEqual([
      { status: 'running', position: 4 },
    ]);
    await dumps.gzip('cnb.xml.gz', books);

    const report = await runImport(input);

    expect(report).toEqual({
      resumedFrom: 4,
      position: 4,
      counts: {
        recordsRead: 4,
        worksCreated: 4,
        worksMerged: 0,
        recordsExisting: 0,
        recordsFiltered: 0,
        recordsMalformed: 0,
      },
    });
    expect(await catalogueTotals(dataSource)).toEqual({ works: 4, editions: 5, authors: 4 });
    const runs = await dataSource.getRepository(CatalogueImportEntity).findBy({ input });
    expect(runs.map(({ status, position }) => ({ status, position }))).toEqual([
      { status: 'completed', position: 4 },
    ]);
  });

  test('skips the records a running import already processed', async ({
    dataSource,
    dumps,
    runImport,
  }) => {
    const input = await dumps.xml('cnb.xml', [KARIKA, DAN, DAN_AGAIN, ENGLISH]);
    await dataSource
      .getRepository(CatalogueImportEntity)
      .insert({ source: 'nkp_cnb', input, status: 'running', position: 2 });

    const report = await runImport(input);

    expect(report).toMatchObject({ resumedFrom: 2, position: 4 });
    expect((await catalogueWorks(dataSource)).map(({ title }) => title)).toEqual([
      'Good Omens: the nice and accurate prophecies',
      'Popol všetkých zarovná',
    ]);
  });

  test('--restart abandons the running import and starts from the first record', async ({
    dataSource,
    dumps,
    runImport,
  }) => {
    const input = await dumps.xml('cnb.xml', [KARIKA, DAN]);
    await dataSource
      .getRepository(CatalogueImportEntity)
      .insert({ source: 'nkp_cnb', input, status: 'running', position: 2 });

    const report = await runImport(input, { restart: true });

    expect(report).toMatchObject({ resumedFrom: 0, position: 2 });
    expect(report.counts).toMatchObject({ worksCreated: 2 });
    const runs = await dataSource.getRepository(CatalogueImportEntity).findBy({ input });
    expect(runs.map(({ status }) => status).toSorted()).toEqual(['abandoned', 'completed']);
  });
});
