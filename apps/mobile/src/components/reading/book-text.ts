import { t } from '../../i18n';
import type { BookSummary } from '../../reading/reading-types';

export function authorsOf(book: BookSummary): string {
  return book.authors.map((author) => author.name).join(t('reading.format.listSeparator'));
}

export function bookLabelOf(book: BookSummary): string {
  const authors = authorsOf(book);

  return authors === ''
    ? book.title
    : t('reading.format.bookWithAuthors', { title: book.title, authors });
}
