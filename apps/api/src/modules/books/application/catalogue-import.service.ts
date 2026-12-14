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

const RESTART_HINT = 'run it with --restart to start over';

export class UnsupportedCatalogueDumpError extends Error {
  constructor(source: CatalogueSourceName) {
    super(`No dump reader can import the source ${source}`);
  }
}

export class CatalogueImportBusyError extends Error {
  constructor(source: CatalogueSourceName, input: string) {
    super(`Another process is importing ${input} of ${source}; wait until it stops`);
  }
}

export class CatalogueImportMismatchError extends Error {
  constructor(reason: string) {
    super(`The running import cannot be resumed: ${reason}; ${RESTART_HINT}`);
  }
}

export class CatalogueDumpEndedEarlyError extends Error {
  constructor(position: number, checkpoint: number) {
    super(
      `The dump ended after record ${String(position)}, before the checkpoint at record ${String(checkpoint)}; ${RESTART_HINT}`,
    );
  }
}

type CountKey = Exclude<keyof ImportCounts, 'recordsRead'>;

const COUNT_OF_STORED: Readonly<Record<StoredRecord['status'], CountKey>> = {
  created: 'worksCreated',
  merged: 'worksMerged',
  existing: 'recordsExisting',
  conflict: 'recordsConflicting',
};

interface ClaimedImport extends CatalogueImportOptions {
  readonly reader: CatalogueDumpReader;
}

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

    const claim = await this.imports.claim(request.source, request.input);
    if (!claim) {
      throw new CatalogueImportBusyError(request.source, request.input);
    }

    try {
      return await this.importClaimed({
        ...request,
        languages: normalisedLanguages(request.languages),
        reader,
      });
    } finally {
      await claim.release();
    }
  }

  private async importClaimed(request: ClaimedImport): Promise<CatalogueImportResult> {
    const run = await this.runFor(request);
    const resumedFrom = run.position;
    let counts: ImportCounts = run.counts;
    let position = 0;

    try {
      for await (const item of request.reader.read(request.source, request.input)) {
        if (position < resumedFrom) {
          position += 1;
          continue;
        }

        const before = counts;
        const outcome = await this.outcomeOf(item, request, run.id, position + 1, before);
        counts = withOutcome(before, outcome);
        position += 1;
        if (position % IMPORT_CHECKPOINT_EVERY === 0) {
          await this.imports.checkpoint(run.id, position, counts);
          this.logProgress(position, counts);
        }
      }
    } catch (error) {
      await this.saveAfterFailure(request.source, run.id, Math.max(resumedFrom, position), counts);
      throw error;
    }

    if (position < resumedFrom) {
      throw new CatalogueDumpEndedEarlyError(position, resumedFrom);
    }

    await this.imports.complete(run.id, position, counts);
    this.logProgress(position, counts);

    return { resumedFrom, position, counts };
  }

  private async runFor(request: ClaimedImport): Promise<CatalogueImportRun> {
    const fingerprint = await request.reader.fingerprint(request.input);
    if (request.restart) {
      await this.imports.abandonRunning(request.source, request.input);
    }

    const running = await this.imports.findRunning(request.source, request.input);
    if (!running) {
      return this.imports.start({
        source: request.source,
        input: request.input,
        fingerprint,
        languages: request.languages,
      });
    }

    if (running.fingerprint !== fingerprint) {
      throw new CatalogueImportMismatchError('the dump file changed since the run started');
    }

    if (running.languages.join(',') !== request.languages.join(',')) {
      throw new CatalogueImportMismatchError(
        `the run imports the languages ${running.languages.join(',')}, not ${request.languages.join(',')}`,
      );
    }

    this.logger.log(
      `Resuming the import of ${request.source} after record ${String(running.position)}`,
    );

    return running;
  }

  private async outcomeOf(
    item: DumpItem,
    request: ClaimedImport,
    runId: string,
    position: number,
    counts: ImportCounts,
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

    const stored = await this.store.store(relevance.record, {
      runId,
      position,
      countsAfter: (result) => withOutcome(counts, COUNT_OF_STORED[result.status]),
    });
    if (stored.status === 'conflict') {
      this.logger.warn(`Record ${String(position)} left out as a conflict`);
    }

    return COUNT_OF_STORED[stored.status];
  }

  private async saveAfterFailure(
    source: CatalogueSourceName,
    runId: string,
    position: number,
    counts: ImportCounts,
  ): Promise<void> {
    try {
      await this.imports.checkpoint(runId, position, counts);
      this.logger.error(
        `Import of ${source} stopped after record ${String(position)}; run it again to resume there`,
      );
    } catch {
      this.logger.error(`Import of ${source} stopped; its checkpoint could not be saved`);
    }
  }

  private logProgress(position: number, counts: ImportCounts): void {
    this.logger.log(
      `Record ${String(position)}: ${String(counts.worksCreated)} works created, ${String(counts.worksMerged)} merged into existing works, ${String(counts.recordsExisting)} already in the catalogue, ${String(counts.recordsFiltered)} filtered, ${String(counts.recordsMalformed)} malformed, ${String(counts.recordsConflicting)} conflicting`,
    );
  }
}

function withOutcome(counts: ImportCounts, outcome: CountKey): ImportCounts {
  return { ...counts, recordsRead: counts.recordsRead + 1, [outcome]: counts[outcome] + 1 };
}

function normalisedLanguages(languages: readonly string[]): readonly string[] {
  return [...new Set(languages.map((language) => language.trim().toLowerCase()))].toSorted();
}
