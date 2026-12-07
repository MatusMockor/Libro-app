import { t, type MessageKey } from '../i18n';

export interface PluralForms {
  readonly one: MessageKey;
  readonly few: MessageKey;
  readonly many: MessageKey;
}

export function plural(count: number, forms: PluralForms): string {
  return t(pluralKey(count, forms), { count });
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
