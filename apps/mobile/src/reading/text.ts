import { t, type MessageKey } from '../i18n';

export type TemplateValues = Readonly<Record<string, string | number>>;

export interface PluralForms {
  readonly one: MessageKey;
  readonly few: MessageKey;
  readonly many: MessageKey;
}

const PLACEHOLDER = /\{(\w+)\}/g;

export function fill(key: MessageKey, values: TemplateValues): string {
  return t(key).replace(PLACEHOLDER, (match, name: string) => String(values[name] ?? match));
}

export function plural(count: number, forms: PluralForms): string {
  return fill(pluralKey(count, forms), { count });
}

function pluralKey(count: number, forms: PluralForms): MessageKey {
  if (count === 1) {
    return forms.one;
  }

  if (count >= 2 && count <= 4) {
    return forms.few;
  }

  return forms.many;
}
