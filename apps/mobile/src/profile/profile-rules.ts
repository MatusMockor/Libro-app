import type { MessageKey } from '../i18n';

const HANDLE_PATTERN = /^[a-z0-9]+([._][a-z0-9]+)*$/;
const HANDLE_MIN_LENGTH = 3;
const HANDLE_MAX_LENGTH = 30;

export const DISPLAY_NAME_MAX_LENGTH = 50;
export const BIO_MAX_LENGTH = 300;
export const QUOTE_MAX_LENGTH = 300;
export const CAFE_MAX_LENGTH = 100;
export const MAX_GENRES = 10;
export const MAX_TOP_BOOKS = 3;
export const REPORT_TEXT_MAX_LENGTH = 500;

export function normaliseHandle(handle: string): string {
  return handle.trim().toLowerCase();
}

export function handleProblem(handle: string): MessageKey | undefined {
  const normalised = normaliseHandle(handle);
  const length = codePointLength(normalised);
  if (length < HANDLE_MIN_LENGTH || length > HANDLE_MAX_LENGTH) {
    return 'profile.edit.handleInvalid';
  }

  if (!HANDLE_PATTERN.test(normalised)) {
    return 'profile.edit.handleInvalid';
  }

  return undefined;
}

export function normaliseText(text: string): string {
  return text.normalize('NFC').trim();
}

export function exceeds(text: string, maxLength: number): boolean {
  return codePointLength(normaliseText(text)) > maxLength;
}

export function codePointLength(text: string): number {
  return Array.from(text).length;
}
