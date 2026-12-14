import { setSeederFactory, type FactoryCallback } from 'typeorm-extension';
import { DEFAULT_CATALOGUE_LANGUAGES } from '../domain/catalogue-language.js';
import { CatalogueImportEntity } from '../persistence/catalogue-import.entity.js';

export interface CatalogueImportFactoryMeta {
  source?: string;
  input?: string;
  inputFingerprint?: string;
  languages?: string[];
  status?: string;
  position?: number;
  recordsRead?: number;
}

const FIRST_SERIAL = 1;

export function createCatalogueImportFactory(): FactoryCallback<
  CatalogueImportEntity,
  CatalogueImportFactoryMeta
> {
  let serial = FIRST_SERIAL;

  return (meta) => {
    const current = String(serial++);

    return Object.assign(new CatalogueImportEntity(), {
      source: 'nkp_cnb',
      input: `/imports/sample-${current}.xml`,
      inputFingerprint: `0:sample-${current}`,
      languages: DEFAULT_CATALOGUE_LANGUAGES.toSorted(),
      status: 'running',
      position: 0,
      ...meta,
    });
  };
}

export default setSeederFactory(CatalogueImportEntity, createCatalogueImportFactory());
