import type { Outcome } from '../auth/outcome';

export type PageCursor = string | number;

export interface Page<T> {
  readonly items: readonly T[];
  readonly next: PageCursor | undefined;
}

export type PageLoader<T> = (cursor: PageCursor | undefined) => Promise<Outcome<Page<T>>>;

export function offsetOf(cursor: PageCursor | undefined): number {
  return typeof cursor === 'number' ? cursor : 0;
}

export function textCursorOf(cursor: PageCursor | undefined): string | undefined {
  return typeof cursor === 'string' ? cursor : undefined;
}

export function nextOf(next: PageCursor | null): PageCursor | undefined {
  return next ?? undefined;
}
