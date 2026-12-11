import type { CatalogueImportCounts } from '../catalogue-importer.js';
import type { CatalogueSourceName } from '../domain/catalogue-source-name.js';

export const CATALOGUE_IMPORT_REPOSITORY = Symbol('CATALOGUE_IMPORT_REPOSITORY');

export type ImportCounts = CatalogueImportCounts;

export interface CatalogueImportRun {
  readonly id: string;
  readonly position: number;
  readonly fingerprint: string;
  readonly languages: readonly string[];
  readonly counts: ImportCounts;
}

export interface NewCatalogueImportRun {
  readonly source: CatalogueSourceName;
  readonly input: string;
  readonly fingerprint: string;
  readonly languages: readonly string[];
}

export interface CatalogueImportClaim {
  release(): Promise<void>;
}

export class CatalogueImportRunLostError extends Error {
  constructor(runId: string) {
    super(`The import run ${runId} is no longer running; another process abandoned or finished it`);
  }
}

export interface CatalogueImportRepository {
  claim(source: CatalogueSourceName, input: string): Promise<CatalogueImportClaim | undefined>;
  findRunning(source: CatalogueSourceName, input: string): Promise<CatalogueImportRun | undefined>;
  start(run: NewCatalogueImportRun): Promise<CatalogueImportRun>;
  abandonRunning(source: CatalogueSourceName, input: string): Promise<void>;
  checkpoint(runId: string, position: number, counts: ImportCounts): Promise<void>;
  complete(runId: string, position: number, counts: ImportCounts): Promise<void>;
}
