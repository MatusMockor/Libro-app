export const CATALOGUE_SOURCES = ['open_library', 'nkp_cnb', 'nkp_skc'] as const;

export type CatalogueSourceName = (typeof CATALOGUE_SOURCES)[number];

export function isCatalogueSourceName(value: string): value is CatalogueSourceName {
  return (CATALOGUE_SOURCES as readonly string[]).includes(value);
}

export type AuthorAuthority = 'open_library' | 'nkp_authority';

export const AUTHORITY_OF_SOURCE: Readonly<Record<CatalogueSourceName, AuthorAuthority>> = {
  open_library: 'open_library',
  nkp_cnb: 'nkp_authority',
  nkp_skc: 'nkp_authority',
};
