import { Inject, Injectable, Logger } from '@nestjs/common';
import type {
  CatalogueImporter,
  CatalogueImportOptions,
  CatalogueImportResult,
} from '../catalogue-importer.js';
import { relevantRecord } from '../domain/catalogue-record.js';
import type { CatalogueSourceName } from '../domain/catalogue-source-name.js';
import {
  CATALOGUE_IMPORT_REPOSITORY,
  type CatalogueImportRepository,
  type CatalogueImportRun,
  type ImportCounts,
} from './catalogue-import-repository.js';
import type { StoredRecord } from './catalogue-record-repository.js';
import { CatalogueRecordStoreService } from './catalogue-record-store.service.js';
import {
  CATALOGUE_DUMP_READERS,
  type CatalogueDumpReader,
  type DumpItem,
} from './catalogue-sources.js';

export const IMPORT_CHECKPOINT_EVERY = 500;

export class UnsupportedCatalogueDumpError extends Error {
  constructor(source: CatalogueSourceName) {
    super(`No dump reader can import the source ${source}`);
  }
}

type CountKey = keyof ImportCounts;

const COUNT_OF_STORED: Readonly<Record<StoredRecord['status'], CountKey>> = {
  created: 'worksCreated',
  merged: 'worksMerged',
  existing: 'recordsExisting',
};

@Injectable()
export class CatalogueImportService implements CatalogueImporter {
  private readonly logger = new Logger(CatalogueImportService.name);

  constructor(
    @Inject(CATALOGUE_DUMP_READERS) private readonly readers: readonly CatalogueDumpReader[],
    @Inject(CATALOGUE_IMPORT_REPOSITORY) private readonly imports: CatalogueImportRepository,
    private readonly store: CatalogueRecordStoreService,
  ) {}

  get dumpSources(): readonly CatalogueSourceName[] {
    return this.readers.flatMap((reader) => reader.sources);
  }

  async import(request: CatalogueImportOptions): Promise<CatalogueImportResult> {
    const reader = this.readers.find((candidate) => candidate.sources.includes(request.source));
    if (!reader) {
      throw new UnsupportedCatalogueDumpError(request.source);
    }

    const run = await this.runFor(request);
    const resumedFrom = run.position;
    const counts: Record<CountKey, number> = { ...run.counts };
    let position = 0;

    try {
      for await (const item of reader.read(request.source, request.input)) {
        if (position < resumedFrom) {
          position += 1;
          continue;
        }

        const outcome = await this.outcomeOf(item, request, position + 1);
        counts.recordsRead += 1;
        counts[outcome] += 1;
        position += 1;
        if (position % IMPORT_CHECKPOINT_EVERY === 0) {
          await this.imports.checkpoint(run.id, position, counts);
          this.logProgress(position, counts);
        }
      }
    } catch (error) {
      const checkpoint = Math.max(resumedFrom, position);
      await this.imports.checkpoint(run.id, checkpoint, counts);
      this.logger.error(
        `Import of ${request.source} stopped after record ${String(checkpoint)}; run it again to resume there`,
      );
      throw error;
    }

    const finalPosition = Math.max(position, resumedFrom);
    await this.imports.complete(run.id, finalPosition, counts);
    this.logProgress(finalPosition, counts);

    return { resumedFrom, position: finalPosition, counts };
  }

  private async runFor(request: CatalogueImportOptions): Promise<CatalogueImportRun> {
    if (request.restart) {
      await this.imports.abandonRunning(request.source, request.input);
    }

    const running = await this.imports.findRunning(request.source, request.input);
    if (running) {
      this.logger.log(
        `Resuming the import of ${request.source} after record ${String(running.position)}`,
      );
      return running;
    }

    return this.imports.start(request.source, request.input);
  }

  private async outcomeOf(
    item: DumpItem,
    request: CatalogueImportOptions,
    position: number,
  ): Promise<CountKey> {
    if (item.kind === 'malformed') {
      this.logger.warn(`Record ${String(position)} skipped: ${item.reason}`);
      return 'recordsMalformed';
    }

    if (item.kind === 'filtered') {
      return 'recordsFiltered';
    }

    const relevance = relevantRecord(item.record, request.languages);
    if (!relevance.relevant) {
      return 'recordsFiltered';
    }

    const stored = await this.store.store(relevance.record);

    return COUNT_OF_STORED[stored.status];
  }

  private logProgress(position: number, counts: ImportCounts): void {
    this.logger.log(
      `Record ${String(position)}: ${String(counts.worksCreated)} works created, ${String(counts.worksMerged)} merged into existing works, ${String(counts.recordsExisting)} already in the catalogue, ${String(counts.recordsFiltered)} filtered, ${String(counts.recordsMalformed)} malformed`,
    );
  }
}
