import { describe, expect } from 'vitest';
import type { DataSource, QueryRunner } from 'typeorm';
import {
  CATALOGUE_RECORD_REPOSITORY,
  type CatalogueRecordRepository,
} from '../../../src/modules/books/application/catalogue-record-repository.js';
import { syntheticIsbn13 } from '../../../src/modules/books/factories/synthetic-isbn13.js';
import type { WorkFactoryMeta } from '../../../src/modules/books/factories/work.factory.js';
import { AuthorEntity } from '../../../src/modules/books/persistence/author.entity.js';
import { EditionEntity } from '../../../src/modules/books/persistence/edition.entity.js';
import { WorkAuthorEntity } from '../../../src/modules/books/persistence/work-author.entity.js';
import { WorkSearchEntity } from '../../../src/modules/books/persistence/work-search.entity.js';
import { WorkEntity } from '../../../src/modules/books/persistence/work.entity.js';
import { test as base } from '../../support/integration-test.js';
import { requestsWaitingForSessionLock } from '../../support/session-lock.js';

const test = base
  .extend('works', ({ factories }) => factories.get<WorkEntity, WorkFactoryMeta>(WorkEntity))
  .extend(
    'addWork',
    ({ works }) =>
      (meta: WorkFactoryMeta) =>
        works.setMeta({ editions: [], ...meta }).save(),
  )
  .extend(
    'documentOf',
    ({ dataSource }) =>
      async ({ id }: WorkEntity) =>
        (await dataSource.getRepository(WorkSearchEntity).findOneBy({ workId: id }))?.document,
  )
  .extend('transaction', ({ dataSource }, { onCleanup }) => {
    const opened: QueryRunner[] = [];
    onCleanup(async () => {
      for (const runner of opened) {
        await closeTransaction(runner);
      }
    });

    return async () => {
      const runner = await openTransaction(dataSource);
      opened.push(runner);

      return runner;
    };
  });

async function openTransaction(dataSource: DataSource): Promise<QueryRunner> {
  const runner = dataSource.createQueryRunner();
  await runner.connect();
  await runner.startTransaction();

  return runner;
}

async function closeTransaction(runner: QueryRunner): Promise<void> {
  if (runner.isTransactionActive) {
    await runner.rollbackTransaction();
  }

  await runner.release();
}

function edition(title: string | null, isbn13: string | null = null) {
  return { isbn13, language: 'sk', title, publishedYear: null };
}

function firstAuthorIdOf(work: WorkEntity): string {
  return work.workAuthors.find(({ position }) => position === 1)?.author.id ?? '';
}

describe('the search row of a work', () => {
  test('holds the normalised title, edition titles and authors in credit order', async ({
    dataSource,
    addWork,
  }) => {
    const work = await addWork({
      title: 'Dobré znamenia',
      authors: ['Terry Pratchett', 'Neil Gaiman'],
      editions: [edition('Good Omens'), edition('Good Omens'), edition(null)],
    });

    expect(await dataSource.getRepository(WorkSearchEntity).find()).toEqual([
      {
        workId: work.id,
        title: 'dobre znamenia',
        document: ' dobre znamenia good omens terry pratchett neil gaiman',
      },
    ]);
  });

  test('follows a renamed author in every work of that author only', async ({
    dataSource,
    addWork,
    documentOf,
  }) => {
    const omens = await addWork({ title: 'Omens', authors: ['Terry Prachet', 'Neil Gaiman'] });
    const mort = await addWork({ title: 'Mort', authors: [] });
    const other = await addWork({ title: 'Proces', authors: ['Franz Kafka'] });
    const authorId = firstAuthorIdOf(omens);
    await dataSource
      .getRepository(WorkAuthorEntity)
      .insert({ workId: mort.id, authorId, position: 1 });

    await dataSource
      .getRepository(AuthorEntity)
      .update({ id: authorId }, { name: 'Terry Pratchett' });

    expect(await documentOf(omens)).toBe(' omens terry pratchett neil gaiman');
    expect(await documentOf(mort)).toBe(' mort terry pratchett');
    expect(await documentOf(other)).toBe(' proces franz kafka');
  });

  test('follows a changed title', async ({ dataSource, addWork }) => {
    const work = await addWork({ title: 'Process', authors: ['Franz Kafka'] });

    await dataSource.getRepository(WorkEntity).update({ id: work.id }, { title: 'Zámok' });

    expect(
      await dataSource.getRepository(WorkSearchEntity).findOneBy({ workId: work.id }),
    ).toMatchObject({ title: 'zamok', document: ' zamok franz kafka' });
  });

  test('follows an edition title that is added, changed, moved and removed', async ({
    dataSource,
    addWork,
    documentOf,
  }) => {
    const editions = dataSource.getRepository(EditionEntity);
    const trial = await addWork({ title: 'Proces', authors: ['Franz Kafka'] });
    const castle = await addWork({ title: 'Zámok', authors: ['Franz Kafka'] });
    const added = editions.create({ ...edition('The Trial'), work: { id: trial.id } });

    await editions.save(added);
    expect(await documentOf(trial)).toBe(' proces the trial franz kafka');

    await editions.update({ id: added.id }, { title: 'Der Prozess' });
    expect(await documentOf(trial)).toBe(' proces der prozess franz kafka');

    await editions.update({ id: added.id }, { work: { id: castle.id } });
    expect(await documentOf(trial)).toBe(' proces franz kafka');
    expect(await documentOf(castle)).toBe(' zamok der prozess franz kafka');

    await editions.update({ id: added.id }, { title: null });
    expect(await documentOf(castle)).toBe(' zamok franz kafka');

    await editions.update({ id: added.id }, { title: 'Das Schloss' });
    await editions.delete({ id: added.id });
    expect(await documentOf(castle)).toBe(' zamok franz kafka');
  });

  test('follows a removed and a reordered author credit', async ({
    dataSource,
    addWork,
    documentOf,
  }) => {
    const credits = dataSource.getRepository(WorkAuthorEntity);
    const work = await addWork({ title: 'Omens', authors: ['Terry Pratchett', 'Neil Gaiman'] });

    await credits.update({ workId: work.id, position: 1 }, { position: 3 });
    expect(await documentOf(work)).toBe(' omens neil gaiman terry pratchett');

    await credits.delete({ workId: work.id, position: 3 });
    expect(await documentOf(work)).toBe(' omens neil gaiman');
  });

  test('goes away with its work', async ({ dataSource, addWork }) => {
    const deleted = await addWork({ title: 'Omens', editions: [edition('Good Omens')] });
    const kept = await addWork({ title: 'Mort' });

    await dataSource.getRepository(WorkEntity).delete({ id: deleted.id });

    const rows = await dataSource.getRepository(WorkSearchEntity).find();
    expect(rows.map(({ workId }) => workId)).toEqual([kept.id]);
  });

  test('takes the edition titles an import merges into a known work', async ({
    app,
    addWork,
    documentOf,
  }) => {
    const work = await addWork({
      title: 'Dobré znamenia',
      authors: ['Terry Pratchett'],
      editions: [edition(null, syntheticIsbn13(1))],
    });

    const stored = await app
      .get<CatalogueRecordRepository>(CATALOGUE_RECORD_REPOSITORY, { strict: false })
      .store({
        source: 'open_library',
        workExternalId: 'OL1W',
        title: 'Good Omens',
        authors: [{ name: 'Terry Pratchett', externalId: 'OL1A' }],
        editions: [
          { ...edition(null, null), isbn13: syntheticIsbn13(1) },
          { ...edition('Good Omens'), isbn13: syntheticIsbn13(2) },
        ],
      });

    expect(stored).toMatchObject({ status: 'merged', workId: work.id });
    expect(await documentOf(work)).toBe(' dobre znamenia good omens terry pratchett');
  });

  test('keeps the edition titles two concurrent transactions add to one work', async ({
    dataSource,
    addWork,
    documentOf,
    transaction,
  }) => {
    const work = await addWork({ title: 'Proces', authors: ['Franz Kafka'] });
    const first = await transaction();
    const second = await transaction();

    await first.manager.insert(EditionEntity, { ...edition('Der Prozess'), work });
    const waiting = second.manager.insert(EditionEntity, { ...edition('The Trial'), work });
    expect(
      await requestsWaitingForSessionLock(dataSource, 1, 'INSERT INTO "books"."editions"%'),
    ).toBe(1);
    await first.commitTransaction();
    await waiting;
    await second.commitTransaction();

    expect(await documentOf(work)).toBe(' proces der prozess the trial franz kafka');
  });

  test('takes the new name of an author renamed while a work is being credited', async ({
    dataSource,
    addWork,
    documentOf,
    transaction,
  }) => {
    const known = await addWork({ title: 'Mort', authors: ['Terry Prachet'] });
    const credited = await addWork({ title: 'Omens', authors: [] });
    const authorId = firstAuthorIdOf(known);
    const crediting = await transaction();
    const renaming = await transaction();

    await crediting.manager.insert(WorkAuthorEntity, {
      workId: credited.id,
      authorId,
      position: 1,
    });
    const waiting = renaming.manager.update(
      AuthorEntity,
      { id: authorId },
      { name: 'Terry Pratchett' },
    );
    expect(await requestsWaitingForSessionLock(dataSource, 1, 'UPDATE "books"."authors"%')).toBe(1);
    await crediting.commitTransaction();
    await waiting;
    await renaming.commitTransaction();

    expect(await documentOf(known)).toBe(' mort terry pratchett');
    expect(await documentOf(credited)).toBe(' omens terry pratchett');
  });
});
