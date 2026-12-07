import { sk } from './sk';

export const LOCALES = ['sk'] as const;

export type Locale = (typeof LOCALES)[number];

export type MessageKey = keyof typeof sk;

export type Dictionary = Readonly<Record<MessageKey, string>>;

export const DEFAULT_LOCALE: Locale = 'sk';

const DICTIONARIES: Readonly<Record<Locale, Dictionary>> = { sk };

export type MessageParams = Readonly<Record<string, string | number>>;

export function translate(
  key: MessageKey,
  params: MessageParams = {},
  locale: Locale = DEFAULT_LOCALE,
): string {
  return DICTIONARIES[locale][key].replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    const value = params[name];

    return value === undefined ? placeholder : String(value);
  });
}
