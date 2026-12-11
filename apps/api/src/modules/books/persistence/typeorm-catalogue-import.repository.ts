import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type QueryRunner, Repository } from 'typeorm';
import type {
  CatalogueImportClaim,
  CatalogueImportRepository,
  CatalogueImportRun,
  ImportCounts,
  NewCatalogueImportRun,
} from '../application/catalogue-import-repository.js';
import type { CatalogueSourceName } from '../domain/catalogue-source-name.js';
import { RUNNING_IMPORT, saveImportProgress } from './catalogue-import-progress.repository.js';
import { CatalogueImportEntity } from './catalogue-import.entity.js';

const TRY_LOCK = `SELECT pg_try_advisory_lock(hashtextextended($1, 0)) AS locked`;
const UNLOCK = `SELECT pg_advisory_unlock(hashtextextended($1, 0))`;

@Injectable()
export class TypeOrmCatalogueImportRepository implements CatalogueImportRepository {
  constructor(
    @InjectRepository(CatalogueImportEntity)
    private readonly imports: Repository<CatalogueImportEntity>,
    private readonly dataSource: DataSource,
  ) {}

  async claim(
    source: CatalogueSourceName,
    input: string,
  ): Promise<CatalogueImportClaim | undefined> {
    const key = `books.catalogue_imports/${source}/${input}`;
    const runner = this.dataSource.createQueryRunner();
    await runner.connect();
    const locked = await this.tryLock(runner, key);
    if (!locked) {
      await runner.release();
      return undefined;
    }

    return {
      release: async () => {
        try {
          await runner.query(UNLOCK, [key]);
        } finally {
          await runner.release();
        }
      },
    };
  }

  private async tryLock(runner: QueryRunner, key: string): Promise<boolean> {
    try {
      const rows = (await runner.query(TRY_LOCK, [key])) as { locked: boolean }[];

      return rows[0]?.locked === true;
    } catch (error) {
      await runner.release();
      throw error;
    }
  }

  async findRunning(
    source: CatalogueSourceName,
    input: string,
  ): Promise<CatalogueImportRun | undefined> {
    const run = await this.imports.findOneBy({ source, input, status: RUNNING_IMPORT });

    return run ? toRun(run) : undefined;
  }

  async start(run: NewCatalogueImportRun): Promise<CatalogueImportRun> {
    const started = await this.imports.save(
      this.imports.create({
        source: run.source,
        input: run.input,
        inputFingerprint: run.fingerprint,
        languages: [...run.languages],
        status: RUNNING_IMPORT,
      }),
    );

    return toRun(started);
  }

  async abandonRunning(source: CatalogueSourceName, input: string): Promise<void> {
    await this.imports.update(
      { source, input, status: RUNNING_IMPORT },
      { status: 'abandoned', finishedAt: () => 'clock_timestamp()' },
    );
  }

  async checkpoint(runId: string, position: number, counts: ImportCounts): Promise<void> {
    await saveImportProgress(this.imports.manager, runId, position, counts);
  }

  async complete(runId: string, position: number, counts: ImportCounts): Promise<void> {
    await saveImportProgress(this.imports.manager, runId, position, counts, {
      status: 'completed',
      finishedAt: () => 'clock_timestamp()',
    });
  }
}

function toRun(entity: CatalogueImportEntity): CatalogueImportRun {
  return {
    id: entity.id,
    position: entity.position,
    fingerprint: entity.inputFingerprint,
    languages: entity.languages,
    counts: {
      recordsRead: entity.recordsRead,
      worksCreated: entity.worksCreated,
      worksMerged: entity.worksMerged,
      recordsExisting: entity.recordsExisting,
      recordsFiltered: entity.recordsFiltered,
      recordsMalformed: entity.recordsMalformed,
      recordsConflicting: entity.recordsConflicting,
    },
  };
}
