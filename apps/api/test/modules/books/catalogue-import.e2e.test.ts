import { describe, expect } from 'vitest';
import { MAX_MARC_RECORD_CHARACTERS } from '../../../src/modules/books/sources/nkp/marc-xml-parser.js';
import { fileFingerprint } from '../../../src/modules/books/sources/file-fingerprint.js';
import { syntheticIsbn13 } from '../../../src/modules/books/factories/synthetic-isbn13.js';
import type { CatalogueImportFactoryMeta } from '../../../src/modules/books/factories/catalogue-import.factory.js';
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
import { DumpDirectory, marcCollectionOf, marcRecord, type MarcBook } from './marc-dump.js';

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
    'runningImport',
    ({ factories }) =>
      async (input: string, position: number, languages = SORTED_DEFAULT_LANGUAGES) => {
        await factories
          .get<CatalogueImportEntity, CatalogueImportFactoryMeta>(CatalogueImportEntity)
          .setMeta({
            input,
            inputFingerprint: await fileFingerprint(input),
            languages: [...languages],
            position,
          })
          .save();
      },
  )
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

const SORTED_DEFAULT_LANGUAGES = DEFAULT_CATALOGUE_LANGUAGES.toSorted();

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
        recordsConflicting: 0,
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
      recordsConflicting: 0,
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

  test('imports Spanish editions when Spanish is asked for', async ({
    dataSource,
    dumps,
    runImport,
  }) => {
    const input = await dumps.xml('cnb.xml', [
      KARIKA,
      {
        title: 'Cien años de soledad',
        isbns: [syntheticIsbn13(90)],
        language: 'spa',
        year: '1967',
      },
    ]);

    const report = await runImport(input, { languages: ['es'] });

    expect(report.counts).toMatchObject({ worksCreated: 1, recordsFiltered: 1 });
    expect((await catalogueWorks(dataSource)).map(({ title }) => title)).toEqual([
      'Cien años de soledad',
    ]);
  });

  test('an interrupted import keeps its checkpoint and refuses a changed dump', async ({
    dataSource,
    dumps,
    runImport,
  }) => {
    const books = [KARIKA, DAN, DAN_AGAIN, ENGLISH];
    const input = await dumps.gzipWithoutTrailer('cnb.xml.gz', books);
    await expect(runImport(input)).rejects.toThrow();
    await expect(runImport(input)).rejects.toThrow();
    const interrupted = await dataSource.getRepository(CatalogueImportEntity).findBy({ input });
    expect(
      interrupted.map(({ status, position, recordsRead, worksCreated }) => ({
        status,
        position,
        recordsRead,
        worksCreated,
      })),
    ).toEqual([{ status: 'running', position: 4, recordsRead: 4, worksCreated: 4 }]);
    await dumps.gzip('cnb.xml.gz', books);

    await expect(runImport(input)).rejects.toThrow(
      'The running import cannot be resumed: the dump file changed since the run started; run it with --restart to start over',
    );
    const report = await runImport(input, { restart: true });

    expect(report).toEqual({
      resumedFrom: 0,
      position: 4,
      counts: {
        recordsRead: 4,
        worksCreated: 0,
        worksMerged: 0,
        recordsExisting: 4,
        recordsFiltered: 0,
        recordsMalformed: 0,
        recordsConflicting: 0,
      },
    });
    expect(await catalogueTotals(dataSource)).toEqual({ works: 4, editions: 5, authors: 4 });
    const runs = await dataSource.getRepository(CatalogueImportEntity).findBy({ input });
    expect(runs.map(({ status }) => status).toSorted()).toEqual(['abandoned', 'completed']);
  });

  test('refuses to resume a run with other languages', async ({
    dumps,
    runImport,
    runningImport,
  }) => {
    const input = await dumps.xml('cnb.xml', [KARIKA, DAN]);
    await runningImport(input, 1, ['cs']);

    await expect(runImport(input)).rejects.toThrow(
      'The running import cannot be resumed: the run imports the languages cs, not cs,en,sk; run it with --restart to start over',
    );
  });

  test('fails when the dump ends before the checkpoint', async ({
    dataSource,
    dumps,
    runImport,
    runningImport,
  }) => {
    const input = await dumps.xml('cnb.xml', [KARIKA, DAN]);
    await runningImport(input, 10);

    await expect(runImport(input)).rejects.toThrow(
      'The dump ended after record 2, before the checkpoint at record 10; run it with --restart to start over',
    );
    const runs = await dataSource.getRepository(CatalogueImportEntity).findBy({ input });
    expect(runs.map(({ status, position }) => ({ status, position }))).toEqual([
      { status: 'running', position: 10 },
    ]);
  });

  test('refuses a second process importing the same dump, also with --restart', async ({
    dataSource,
    dumps,
    runImport,
  }) => {
    const input = await dumps.xml('cnb.xml', [KARIKA, DAN, DAN_AGAIN, ENGLISH]);

    const outcomes = await Promise.allSettled([
      runImport(input),
      runImport(input),
      runImport(input, { restart: true }),
    ]);

    expect(outcomes.map(({ status }) => status).toSorted()).toEqual([
      'fulfilled',
      'rejected',
      'rejected',
    ]);
    expect(
      outcomes.flatMap((outcome) =>
        outcome.status === 'rejected' ? [(outcome.reason as Error).message] : [],
      ),
    ).toEqual([
      `Another process is importing ${input} of nkp_cnb; wait until it stops`,
      `Another process is importing ${input} of nkp_cnb; wait until it stops`,
    ]);
    const runs = await dataSource.getRepository(CatalogueImportEntity).findBy({ input });
    expect(runs.map(({ status, position }) => ({ status, position }))).toEqual([
      { status: 'completed', position: 4 },
    ]);
    expect(await catalogueTotals(dataSource)).toEqual({ works: 4, editions: 5, authors: 4 });
  });

  test('matches a revised record by its NKP record id when its ISBNs changed', async ({
    dataSource,
    dumps,
    runImport,
  }) => {
    const first = await dumps.xml('first.xml', [
      { ...DAN, recordId: 'cnb003300001', isbns: [syntheticIsbn13(40)] },
    ]);
    const revised = await dumps.xml('revised.xml', [
      { ...DAN, recordId: 'cnb003300001', isbns: [syntheticIsbn13(41)] },
    ]);
    await runImport(first);

    const report = await runImport(revised);

    expect(report.counts).toMatchObject({ worksCreated: 0, worksMerged: 1 });
    expect(await catalogueWorks(dataSource)).toEqual([
      {
        title: 'Nevieš dňa, nevieš hodiny',
        authors: ['Dominik Dán'],
        editions: [
          { isbn13: syntheticIsbn13(40), language: 'sk', publishedYear: 2019 },
          { isbn13: syntheticIsbn13(41), language: 'sk', publishedYear: 2019 },
        ],
      },
    ]);
  });

  test('leaves out a record whose ISBN and record id belong to different works', async ({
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
          { isbn13: syntheticIsbn13(50), language: 'sk', title: null, publishedYear: 2014 },
        ],
      })
      .save();
    const first = await dumps.xml('first.xml', [
      { ...DAN, recordId: 'cnb003300002', isbns: [syntheticIsbn13(51)] },
    ]);
    const conflicting = await dumps.xml('conflicting.xml', [
      { ...DAN, recordId: 'cnb003300002', isbns: [syntheticIsbn13(50), syntheticIsbn13(52)] },
    ]);
    await runImport(first);

    const report = await runImport(conflicting);

    expect(report.counts).toEqual({
      recordsRead: 1,
      worksCreated: 0,
      worksMerged: 0,
      recordsExisting: 0,
      recordsFiltered: 0,
      recordsMalformed: 0,
      recordsConflicting: 1,
    });
    expect(await catalogueTotals(dataSource)).toEqual({ works: 2, editions: 2, authors: 2 });
    const runs = await dataSource
      .getRepository(CatalogueImportEntity)
      .findBy({ input: conflicting });
    expect(runs.map(({ recordsConflicting }) => recordsConflicting)).toEqual([1]);
  });

  test('skips the records a running import already processed', async ({
    dataSource,
    dumps,
    runImport,
    runningImport,
  }) => {
    const input = await dumps.xml('cnb.xml', [KARIKA, DAN, DAN_AGAIN, ENGLISH]);
    await runningImport(input, 2);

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
    runningImport,
  }) => {
    const input = await dumps.xml('cnb.xml', [KARIKA, DAN]);
    await runningImport(input, 2, ['cs']);

    const report = await runImport(input, { restart: true });

    expect(report).toMatchObject({ resumedFrom: 0, position: 2 });
    expect(report.counts).toMatchObject({ worksCreated: 2 });
    const runs = await dataSource.getRepository(CatalogueImportEntity).findBy({ input });
    expect(runs.map(({ status }) => status).toSorted()).toEqual(['abandoned', 'completed']);
  });
});

describe('XML safety of the MARC21 dump reader', () => {
  test('refuses a dump that declares a DTD', async ({ dataSource, dumps, runImport }) => {
    const input = await dumps.raw(
      'cnb.xml',
      marcCollectionOf([marcRecord(KARIKA)], '<!DOCTYPE collection [<!ENTITY a "aaaa">]>'),
    );

    await expect(runImport(input)).rejects.toThrow(
      'The dump declares a DTD, which is not accepted',
    );
    expect(await catalogueTotals(dataSource)).toEqual({ works: 0, editions: 0, authors: 0 });
  });

  test('refuses elements nested too deep', async ({ dumps, runImport }) => {
    const input = await dumps.raw(
      'cnb.xml',
      marcCollectionOf([`${'<marc:x>'.repeat(10)}${'</marc:x>'.repeat(10)}`]),
    );

    await expect(runImport(input)).rejects.toThrow(
      'The dump nests XML elements deeper than 8 levels',
    );
  });

  test('refuses a single text longer than the token limit', async ({ dumps, runImport }) => {
    const input = await dumps.raw(
      'cnb.xml',
      marcCollectionOf([marcRecord({ ...KARIKA, title: 'x'.repeat(70 * 1024) })]),
    );

    await expect(runImport(input)).rejects.toThrow(
      'The dump holds an XML token longer than 65536 characters',
    );
  });

  test('refuses an attribute longer than the token limit', async ({ dumps, runImport }) => {
    const input = await dumps.raw(
      'cnb.xml',
      marcCollectionOf([
        marcRecord(KARIKA).replace('tag="245"', `tag="${'9'.repeat(200 * 1024)}"`),
      ]),
    );

    await expect(runImport(input)).rejects.toThrow(
      'The dump holds an XML token longer than 65536 characters',
    );
  });

  test('counts a record over the size limit as malformed and imports the next one', async ({
    dataSource,
    dumps,
    runImport,
  }) => {
    const filler = `<marc:datafield tag="500" ind1=" " ind2=" "><marc:subfield code="a">${'n'.repeat(1000)}</marc:subfield></marc:datafield>`;
    const oversized = marcRecord(DAN).replace(
      '</marc:record>',
      `${filler.repeat(Math.ceil(MAX_MARC_RECORD_CHARACTERS / 1000))}</marc:record>`,
    );
    const input = await dumps.raw('cnb.xml', marcCollectionOf([oversized, marcRecord(KARIKA)]));

    const report = await runImport(input);

    expect(report.counts).toMatchObject({ recordsRead: 2, recordsMalformed: 1, worksCreated: 1 });
    expect((await catalogueWorks(dataSource)).map(({ title }) => title)).toEqual(['Strach']);
  });

  test('keeps text written as CDATA', async ({ dataSource, dumps, runImport }) => {
    const record = marcRecord({ ...KARIKA, title: 'CDATA_TITLE' }).replace(
      'CDATA_TITLE /',
      '<![CDATA[Strach & spol.]]> /',
    );
    const input = await dumps.raw('cnb.xml', marcCollectionOf([record]));

    await runImport(input);

    expect((await catalogueWorks(dataSource)).map(({ title }) => title)).toEqual(['Strach & spol']);
  });
});
