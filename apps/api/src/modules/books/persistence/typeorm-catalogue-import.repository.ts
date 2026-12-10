import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type {
  CatalogueImportRepository,
  CatalogueImportRun,
  ImportCounts,
} from '../application/catalogue-import-repository.js';
import type { CatalogueSourceName } from '../domain/catalogue-source-name.js';
import { CatalogueImportEntity } from './catalogue-import.entity.js';

const RUNNING = 'running';

@Injectable()
export class TypeOrmCatalogueImportRepository implements CatalogueImportRepository {
  constructor(
    @InjectRepository(CatalogueImportEntity)
    private readonly imports: Repository<CatalogueImportEntity>,
  ) {}

  async findRunning(
    source: CatalogueSourceName,
    input: string,
  ): Promise<CatalogueImportRun | undefined> {
    const run = await this.imports.findOneBy({ source, input, status: RUNNING });

    return run ? toRun(run) : undefined;
  }

  async start(source: CatalogueSourceName, input: string): Promise<CatalogueImportRun> {
    const run = await this.imports.save(this.imports.create({ source, input, status: RUNNING }));

    return toRun(run);
  }

  async abandonRunning(source: CatalogueSourceName, input: string): Promise<void> {
    await this.imports.update(
      { source, input, status: RUNNING },
      { status: 'abandoned', finishedAt: () => 'clock_timestamp()' },
    );
  }

  async checkpoint(runId: string, position: number, counts: ImportCounts): Promise<void> {
    await this.imports.update({ id: runId, status: RUNNING }, { position, ...counts });
  }

  async complete(runId: string, position: number, counts: ImportCounts): Promise<void> {
    await this.imports.update(
      { id: runId, status: RUNNING },
      { position, ...counts, status: 'completed', finishedAt: () => 'clock_timestamp()' },
    );
  }
}

function toRun(entity: CatalogueImportEntity): CatalogueImportRun {
  return {
    id: entity.id,
    position: entity.position,
    counts: {
      recordsRead: entity.recordsRead,
      worksCreated: entity.worksCreated,
      worksMerged: entity.worksMerged,
      recordsExisting: entity.recordsExisting,
      recordsFiltered: entity.recordsFiltered,
      recordsMalformed: entity.recordsMalformed,
    },
  };
}
