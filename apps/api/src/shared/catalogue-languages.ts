const ISO_639_1_OF_639_2: Readonly<Record<string, string>> = {
  slo: 'sk',
  slk: 'sk',
  cze: 'cs',
  ces: 'cs',
  eng: 'en',
  ukr: 'uk',
  ger: 'de',
  deu: 'de',
  pol: 'pl',
  hun: 'hu',
  fre: 'fr',
  fra: 'fr',
  rus: 'ru',
  spa: 'es',
  ita: 'it',
  por: 'pt',
  dut: 'nl',
  nld: 'nl',
  swe: 'sv',
  dan: 'da',
  fin: 'fi',
  hrv: 'hr',
  srp: 'sr',
  slv: 'sl',
  bul: 'bg',
  rum: 'ro',
  ron: 'ro',
  gre: 'el',
  ell: 'el',
  lit: 'lt',
  lav: 'lv',
  est: 'et',
  bel: 'be',
  lat: 'la',
  tur: 'tr',
  heb: 'he',
  ara: 'ar',
  jpn: 'ja',
  chi: 'zh',
  zho: 'zh',
};

export const CATALOGUE_LANGUAGE_CODES: readonly string[] = [
  ...new Set(Object.values(ISO_639_1_OF_639_2)),
].toSorted();

export function isCatalogueLanguage(code: string): boolean {
  return CATALOGUE_LANGUAGE_CODES.includes(code);
}

export function marcCodesOfCatalogueLanguage(code: string): string[] {
  return Object.entries(ISO_639_1_OF_639_2).flatMap(([marc, iso]) => (iso === code ? [marc] : []));
}

export function catalogueLanguageOfMarcCode(code: string): string | undefined {
  return Object.hasOwn(ISO_639_1_OF_639_2, code) ? ISO_639_1_OF_639_2[code] : undefined;
}
