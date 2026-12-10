export const DEFAULT_CATALOGUE_LANGUAGES: readonly string[] = ['sk', 'cs', 'en'];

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
};

export function languageOfMarcCode(code: string): string | undefined {
  return Object.hasOwn(ISO_639_1_OF_639_2, code) ? ISO_639_1_OF_639_2[code] : undefined;
}
