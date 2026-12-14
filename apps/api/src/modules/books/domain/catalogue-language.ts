import {
  catalogueLanguageOfMarcCode,
  isCatalogueLanguage,
  marcCodesOfCatalogueLanguage,
} from '../../../shared/catalogue-languages.js';

export const DEFAULT_CATALOGUE_LANGUAGES: readonly string[] = ['sk', 'cs', 'en'];

export function languageOfMarcCode(code: string): string | undefined {
  return catalogueLanguageOfMarcCode(code);
}

export function marcCodesOfLanguages(languages: readonly string[]): string[] {
  return [...new Set(languages.flatMap((code) => marcCodesOfCatalogueLanguage(code)))];
}

export function isSupportedCatalogueLanguage(code: string): boolean {
  return isCatalogueLanguage(code);
}
