import type { BookSummary } from '../../reading/reading-types';

export function authorsOf(book: BookSummary): string {
  return book.authors.map((author) => author.name).join(', ');
}
