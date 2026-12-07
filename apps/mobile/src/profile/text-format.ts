import { t, type MessageKey } from '../i18n';

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

export function fill(key: MessageKey, values: Readonly<Record<string, string | number>>): string {
  return t(key).replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in values ? String(values[name]) : placeholder,
  );
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  return fill('profile.format.date', {
    day: date.getDate(),
    month: date.getMonth() + 1,
    year: date.getFullYear(),
  });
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

export function authorsOf(book: {
  readonly authors: readonly { readonly name: string }[];
}): string {
  return book.authors.map((author) => author.name).join(t('profile.format.listSeparator'));
}

export function handleOf(handle: string): string {
  return fill('profile.format.handle', { handle });
}

export function labelsOf(labels: readonly string[]): string {
  return labels.reduce((first, second) => fill('profile.format.labels', { first, second }));
}
