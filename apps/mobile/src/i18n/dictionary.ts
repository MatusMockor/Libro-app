import { sk } from './sk';

export const LOCALES = ['sk'] as const;

export type Locale = (typeof LOCALES)[number];

export type MessageKey = keyof typeof sk;

export type Dictionary = Readonly<Record<MessageKey, string>>;

export const DEFAULT_LOCALE: Locale = 'sk';

const DICTIONARIES: Readonly<Record<Locale, Dictionary>> = { sk };

export function translate(key: MessageKey, locale: Locale = DEFAULT_LOCALE): string {
  return DICTIONARIES[locale][key];
}
