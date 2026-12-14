import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Repository } from 'typeorm';
import { isUniqueViolation } from '../../../database/unique-violation.js';
import type {
  CatalogueRecordRepository,
  RecordCheckpoint,
  StoredRecord,
} from '../application/catalogue-record-repository.js';
import type { CatalogueAuthor, CatalogueRecord } from '../domain/catalogue-record.js';
import { AUTHORITY_OF_SOURCE, type AuthorAuthority } from '../domain/catalogue-source-name.js';
import { CatalogueWriteConflictException } from '../application/catalogue-write-conflict.exception.js';
import { saveImportProgress } from './catalogue-import-progress.repository.js';
import { EDITIONS_ISBN13_KEY } from './edition.entity.js';
import { WorkEntity } from './work.entity.js';

const STORE_ATTEMPTS = 2;

const LOCK = `SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`;

const EXISTING_EDITIONS = `
  SELECT isbn13, work_id
  FROM books.editions
  WHERE isbn13 = ANY ($1::char(13)[])
`;

const WORK_OF_SOURCE = `
  SELECT work_id FROM books.work_sources WHERE source = $1 AND external_id = $2
`;

const INSERT_WORK = `INSERT INTO books.works (title) VALUES ($1) RETURNING id`;

const INSERT_WORK_SOURCE = `
  INSERT INTO books.work_sources (source, external_id, work_id)
  VALUES ($1, $2, $3)
  ON CONFLICT DO NOTHING
`;

const AUTHOR_OF_SOURCE = `
  SELECT author_id FROM books.author_sources WHERE source = $1 AND external_id = $2
`;

const INSERT_AUTHOR = `INSERT INTO books.authors (name) VALUES ($1) RETURNING id`;

const INSERT_AUTHOR_SOURCE = `
  INSERT INTO books.author_sources (source, external_id, author_id) VALUES ($1, $2, $3)
`;

const INSERT_WORK_AUTHORS = `
  INSERT INTO books.work_authors (work_id, author_id, position)
  SELECT $1, credited.author_id, credited.position
  FROM unnest($2::uuid[]) WITH ORDINALITY AS credited (author_id, position)
`;

const INSERT_EDITIONS = `
  INSERT INTO books.editions (work_id, isbn13, language, title, published_year)
  SELECT $1, edition.isbn13, edition.language, edition.title, edition.published_year
  FROM jsonb_to_recordset($2::jsonb)
    AS edition (isbn13 text, language text, title text, published_year smallint)
  RETURNING id
`;

interface ExistingEdition {
  readonly isbn13: string;
  readonly work_id: string;
}

interface WorkTarget {
  readonly workId: string;
  readonly status: 'created';
}

@Injectable()
export class TypeOrmCatalogueRecordRepository implements CatalogueRecordRepository {
  constructor(@InjectRepository(WorkEntity) private readonly works: Repository<WorkEntity>) {}

  async store(record: CatalogueRecord, checkpoint?: RecordCheckpoint): Promise<StoredRecord> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await this.works.manager.transaction((manager) =>
          this.storeWithCheckpoint(manager, record, checkpoint),
        );
      } catch (error) {
        if (!isUniqueViolation(error, EDITIONS_ISBN13_KEY)) {
          throw error;
        }

        if (attempt >= STORE_ATTEMPTS) {
          throw new CatalogueWriteConflictException();
        }
      }
    }
  }

  private async storeWithCheckpoint(
    manager: EntityManager,
    record: CatalogueRecord,
    checkpoint: RecordCheckpoint | undefined,
  ): Promise<StoredRecord> {
    const stored = await this.storeIn(manager, record);
    if (checkpoint) {
      await saveImportProgress(
        manager,
        checkpoint.runId,
        checkpoint.position,
        checkpoint.countsAfter(stored),
      );
    }

    return stored;
  }

  private async storeIn(manager: EntityManager, record: CatalogueRecord): Promise<StoredRecord> {
    const authority = AUTHORITY_OF_SOURCE[record.source];
    for (const key of lockKeysOf(record, authority)) {
      await manager.query(LOCK, [key]);
    }

    const isbns = record.editions.map((edition) => edition.isbn13);
    const existing = await manager.query<ExistingEdition[]>(EXISTING_EDITIONS, [isbns]);
    const existingIsbns = new Set(existing.map((edition) => edition.isbn13));
    const missing = record.editions.filter((edition) => !existingIsbns.has(edition.isbn13));
    const sourcedWorkId = await this.workOfSource(manager, record);
    const workIds = [
      ...new Set([
        ...isbns
          .map((isbn) => existing.find((edition) => edition.isbn13 === isbn)?.work_id)
          .filter((workId) => workId !== undefined),
        ...(sourcedWorkId === undefined ? [] : [sourcedWorkId]),
      ]),
    ];
    if (workIds.length > 1) {
      return { status: 'conflict', workIds };
    }

    const [knownWorkId] = workIds;
    if (knownWorkId !== undefined && sourcedWorkId === undefined) {
      await this.linkWorkSource(manager, record, knownWorkId);
    }

    if (missing.length === 0 && knownWorkId !== undefined) {
      return { status: 'existing', workId: knownWorkId };
    }

    const target =
      knownWorkId === undefined
        ? await this.createWork(manager, record, authority)
        : { workId: knownWorkId, status: 'merged' as const };
    const inserted = await manager.query<{ id: string }[]>(INSERT_EDITIONS, [
      target.workId,
      JSON.stringify(
        missing.map((edition) => ({
          isbn13: edition.isbn13,
          language: edition.language,
          title: edition.title,
          published_year: edition.publishedYear,
        })),
      ),
    ]);

    return {
      status: target.status,
      workId: target.workId,
      editionIds: inserted.map(({ id }) => id),
    };
  }

  private async createWork(
    manager: EntityManager,
    record: CatalogueRecord,
    authority: AuthorAuthority,
  ): Promise<WorkTarget> {
    const [work] = await manager.query<{ id: string }[]>(INSERT_WORK, [record.title]);
    const workId = work?.id ?? '';
    const authorIds: string[] = [];
    for (const author of record.authors) {
      authorIds.push(await this.authorIdOf(manager, author, authority));
    }

    await manager.query(INSERT_WORK_AUTHORS, [workId, [...new Set(authorIds)]]);
    await this.linkWorkSource(manager, record, workId);

    return { workId, status: 'created' };
  }

  private async workOfSource(
    manager: EntityManager,
    { source, workExternalId }: CatalogueRecord,
  ): Promise<string | undefined> {
    if (workExternalId === null) {
      return undefined;
    }

    const [row] = await manager.query<{ work_id: string }[]>(WORK_OF_SOURCE, [
      source,
      workExternalId,
    ]);

    return row?.work_id;
  }

  private async linkWorkSource(
    manager: EntityManager,
    { source, workExternalId }: CatalogueRecord,
    workId: string,
  ): Promise<void> {
    if (workExternalId === null) {
      return;
    }

    await manager.query(INSERT_WORK_SOURCE, [source, workExternalId, workId]);
  }

  private async authorIdOf(
    manager: EntityManager,
    { name, externalId }: CatalogueAuthor,
    authority: AuthorAuthority,
  ): Promise<string> {
    if (externalId === null) {
      return this.insertAuthor(manager, name);
    }

    const [known] = await manager.query<{ author_id: string }[]>(AUTHOR_OF_SOURCE, [
      authority,
      externalId,
    ]);
    if (known) {
      return known.author_id;
    }

    const authorId = await this.insertAuthor(manager, name);
    await manager.query(INSERT_AUTHOR_SOURCE, [authority, externalId, authorId]);

    return authorId;
  }

  private async insertAuthor(manager: EntityManager, name: string): Promise<string> {
    const [author] = await manager.query<{ id: string }[]>(INSERT_AUTHOR, [name]);

    return author?.id ?? '';
  }
}

function lockKeysOf(record: CatalogueRecord, authority: AuthorAuthority): string[] {
  const keys = [
    ...record.editions.map((edition) => `books.isbn13/${edition.isbn13}`),
    ...(record.workExternalId === null
      ? []
      : [`books.work_sources/${record.source}/${record.workExternalId}`]),
    ...record.authors
      .filter((author) => author.externalId !== null)
      .map((author) => `books.author_sources/${authority}/${author.externalId ?? ''}`),
  ];

  return [...new Set(keys)].toSorted();
}
