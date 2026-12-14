import type { CatalogueSourceName } from '../domain/catalogue-source-name.js';

export const CATALOGUE_KEY_REPOSITORY = Symbol('CATALOGUE_KEY_REPOSITORY');

export interface WorkSourceKey {
  readonly source: CatalogueSourceName;
  readonly externalId: string;
}

export interface CatalogueKeyRepository {
  knownIsbns(isbn13s: readonly string[]): Promise<ReadonlySet<string>>;
  knownWorkSources(keys: readonly WorkSourceKey[]): Promise<ReadonlySet<string>>;
}

export function workSourceKeyOf({
  source,
  externalId,
}: {
  source: string;
  externalId: string;
}): string {
  return `${source}/${externalId}`;
}
