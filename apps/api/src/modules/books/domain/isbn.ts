import { isbn13FromIsbn10, isValidIsbn10 } from './isbn10.js';
import { isValidIsbn13 } from './isbn13.js';

const LEADING_ISBN = /^[\dXx][\d\s\-Xx]*/;
const ISBN_SEPARATORS = /[\s-]/g;

export function canonicalIsbn13(raw: string): string | undefined {
  const leading = LEADING_ISBN.exec(raw.trim());
  if (!leading) {
    return undefined;
  }

  const compact = leading[0].replace(ISBN_SEPARATORS, '').toUpperCase();
  if (isValidIsbn13(compact)) {
    return compact;
  }

  return isValidIsbn10(compact) ? isbn13FromIsbn10(compact) : undefined;
}
