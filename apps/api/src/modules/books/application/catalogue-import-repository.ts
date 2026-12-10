import type { CatalogueImportCounts } from '../catalogue-importer.js';
import type { CatalogueSourceName } from '../domain/catalogue-source-name.js';

export const CATALOGUE_IMPORT_REPOSITORY = Symbol('CATALOGUE_IMPORT_REPOSITORY');

export type ImportCounts = CatalogueImportCounts;

export interface CatalogueImportRun {
  readonly id: string;
  readonly position: number;
  readonly counts: ImportCounts;
}

export interface CatalogueImportRepository {
  findRunning(source: CatalogueSourceName, input: string): Promise<CatalogueImportRun | undefined>;
  start(source: CatalogueSourceName, input: string): Promise<CatalogueImportRun>;
  abandonRunning(source: CatalogueSourceName, input: string): Promise<void>;
  checkpoint(runId: string, position: number, counts: ImportCounts): Promise<void>;
  complete(runId: string, position: number, counts: ImportCounts): Promise<void>;
}
