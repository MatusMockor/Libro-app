import type { CatalogueRecord } from '../domain/catalogue-record.js';

export const CATALOGUE_RECORD_REPOSITORY = Symbol('CATALOGUE_RECORD_REPOSITORY');

export type StoredRecord =
  | { readonly status: 'created'; readonly workId: string; readonly editionIds: readonly string[] }
  | { readonly status: 'merged'; readonly workId: string; readonly editionIds: readonly string[] }
  | { readonly status: 'existing'; readonly workId: string };

export interface CatalogueRecordRepository {
  store(record: CatalogueRecord): Promise<StoredRecord>;
}
