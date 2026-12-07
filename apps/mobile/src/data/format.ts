import { t, type MessageKey } from '../i18n';

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

interface NamedProfile {
  readonly handle: string;
  readonly displayName: string | null;
}

interface Book {
  readonly title: string;
  readonly authors: readonly { readonly name: string }[];
}

type TemplateValue = string | number;

export function fill(key: MessageKey, values: Readonly<Record<string, TemplateValue>>): string {
  return t(key).replace(/\{(\w+)\}/g, (placeholder: string, name: string) => {
    const value = values[name];
    if (value === undefined) {
      return placeholder;
    }

    return typeof value === 'number' ? value.toString() : value;
  });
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

export function authorsOf(book: Pick<Book, 'authors'>): string {
  return joinList(book.authors.map((author) => author.name));
}

export function bookAuthors(book: Book | null | undefined): string | undefined {
  if (book === null || book === undefined || book.authors.length === 0) {
    return undefined;
  }

  return authorsOf(book);
}

export function bookLine(book: Book | null | undefined): string {
  const authors = bookAuthors(book);
  if (authors === undefined) {
    return bookTitle(book);
  }

  return fill('format.bookWithAuthors', { title: bookTitle(book), authors });
}

export function handleOf(handle: string): string {
  return fill('profile.format.handle', { handle });
}

export function labelsOf(labels: readonly string[]): string {
  return labels.reduce((first, second) => fill('profile.format.labels', { first, second }));
}

export function joinList(items: readonly string[]): string {
  return items.join(t('format.listSeparator'));
}

export function joinFacts(items: readonly (string | null | undefined)[]): string {
  return items.filter(isText).join(t('format.factSeparator'));
}

export function isText(value: string | null | undefined): value is string {
  return value !== null && value !== undefined && value !== '';
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return fill('format.date', {
    day: date.getDate(),
    month: date.getMonth() + 1,
    year: date.getFullYear(),
  });
}

export function formatTime(iso: string): string {
  const date = new Date(iso);

  return fill('format.time', {
    hours: twoDigits(date.getHours()),
    minutes: twoDigits(date.getMinutes()),
  });
}

export function formatDateTime(iso: string): string {
  return fill('format.dateTime', { date: formatDate(iso), time: formatTime(iso) });
}

export function formatPeriod(startIso: string, endIso: string | null): string {
  if (endIso === null) {
    return formatDateTime(startIso);
  }

  const end =
    formatDate(startIso) === formatDate(endIso) ? formatTime(endIso) : formatDateTime(endIso);

  return fill('format.range', { start: formatDateTime(startIso), end });
}

export function formatDuration(seconds: number): string {
  const totalMinutes = Math.floor(Math.max(0, seconds) / SECONDS_PER_MINUTE);
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  if (hours === 0) {
    return fill('profile.duration.minutes', { minutes });
  }

  return fill('profile.duration.hours', { hours, minutes });
}

export function normalizedText(value: string): string {
  return value.normalize('NFC').trim();
}

export function textLength(value: string): number {
  return Array.from(normalizedText(value)).length;
}

function twoDigits(value: number): string {
  return value.toString().padStart(2, '0');
}
