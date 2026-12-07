import type { MessageKey } from '../i18n';

export const MIN_PAGE = 1;
export const MAX_PAGE = 100_000;
export const MIN_QUERY_LENGTH = 2;
export const MAX_QUERY_LENGTH = 100;
export const MAX_REVIEW_LENGTH = 1000;

const WHOLE_NUMBER = /^\d+$/;

export type PageInput =
  | { readonly ok: true; readonly page: number }
  | { readonly ok: false; readonly problem: MessageKey };

export function pageOf(text: string): PageInput {
  const trimmed = text.trim();
  const page = WHOLE_NUMBER.test(trimmed) ? Number(trimmed) : Number.NaN;
  if (!Number.isInteger(page) || page < MIN_PAGE || page > MAX_PAGE) {
    return { ok: false, problem: 'reading.errors.pageInvalid' };
  }

  return { ok: true, page };
}

export function reviewTextProblem(text: string): MessageKey | undefined {
  if (Array.from(text.normalize('NFC').trim()).length > MAX_REVIEW_LENGTH) {
    return 'reading.errors.reviewTooLong';
  }

  return undefined;
}
