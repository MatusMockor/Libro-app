import type { CatalogueSourceName } from './domain/catalogue-source-name.js';

export const CATALOGUE_IMPORTER = Symbol('CATALOGUE_IMPORTER');

export interface CatalogueImportCounts {
  readonly recordsRead: number;
  readonly worksCreated: number;
  readonly worksMerged: number;
  readonly recordsExisting: number;
  readonly recordsFiltered: number;
  readonly recordsMalformed: number;
  readonly recordsConflicting: number;
}

export interface CatalogueImportOptions {
  readonly source: CatalogueSourceName;
  readonly input: string;
  readonly languages: readonly string[];
  readonly restart: boolean;
}

export interface CatalogueImportResult {
  readonly resumedFrom: number;
  readonly position: number;
  readonly counts: CatalogueImportCounts;
}

export interface CatalogueImporter {
  readonly dumpSources: readonly CatalogueSourceName[];
  import(options: CatalogueImportOptions): Promise<CatalogueImportResult>;
}
