import type { EntityManager, QueryDeepPartialEntity } from 'typeorm';
import {
  CatalogueImportRunLostError,
  type ImportCounts,
} from '../application/catalogue-import-repository.js';
import { CatalogueImportEntity } from './catalogue-import.entity.js';

export const RUNNING_IMPORT = 'running';

export async function saveImportProgress(
  manager: EntityManager,
  runId: string,
  position: number,
  counts: ImportCounts,
  changes: QueryDeepPartialEntity<CatalogueImportEntity> = {},
): Promise<void> {
  const result = await manager
    .getRepository(CatalogueImportEntity)
    .update({ id: runId, status: RUNNING_IMPORT }, { ...changes, position, ...counts });
  if (result.affected !== 1) {
    throw new CatalogueImportRunLostError(runId);
  }
}
