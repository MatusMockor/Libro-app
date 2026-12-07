import { t } from '../i18n';

interface NamedProfile {
  readonly handle: string;
  readonly displayName: string | null;
}

interface Book {
  readonly title: string;
  readonly authors: readonly { readonly name: string }[];
}

export function readerName(profile: NamedProfile | null | undefined): string {
  if (profile === null || profile === undefined) {
    return t('home.unknownReader');
  }

  return profile.displayName ?? `@${profile.handle}`;
}

export function bookTitle(book: Book | null | undefined): string {
  return book?.title ?? t('home.unknownBook');
}

export function bookAuthors(book: Book | null | undefined): string | undefined {
  if (book === null || book === undefined || book.authors.length === 0) {
    return undefined;
  }

  return book.authors.map((author) => author.name).join(', ');
}

export function formatDate(iso: string): string {
  const date = new Date(iso);

  return [date.getDate(), date.getMonth() + 1, date.getFullYear()].join('. ');
}

export function formatTime(iso: string): string {
  const date = new Date(iso);

  return `${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

export function codePointLength(value: string): number {
  return Array.from(value).length;
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}

function twoDigits(value: number): string {
  return value.toString().padStart(2, '0');
}
