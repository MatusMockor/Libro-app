import type { CatalogueRecord } from '../domain/catalogue-record.js';
import type { ImportCounts } from './catalogue-import-repository.js';

export const CATALOGUE_RECORD_REPOSITORY = Symbol('CATALOGUE_RECORD_REPOSITORY');

export type StoredRecord =
  | { readonly status: 'created'; readonly workId: string; readonly editionIds: readonly string[] }
  | { readonly status: 'merged'; readonly workId: string; readonly editionIds: readonly string[] }
  | { readonly status: 'existing'; readonly workId: string }
  | { readonly status: 'conflict'; readonly workIds: readonly string[] };

export interface RecordCheckpoint {
  readonly runId: string;
  readonly position: number;
  countsAfter(stored: StoredRecord): ImportCounts;
}

export interface CatalogueRecordRepository {
  store(record: CatalogueRecord, checkpoint?: RecordCheckpoint): Promise<StoredRecord>;
}
