import type { Outcome } from '../auth/outcome';

export type PageCursor = string | number;

export interface Page<T, C = PageCursor> {
  readonly items: readonly T[];
  readonly next: C | undefined;
}

export type PageLoader<T, C = PageCursor> = (cursor: C | undefined) => Promise<Outcome<Page<T, C>>>;

interface OffsetPageResponse<T> {
  readonly items: readonly T[];
  readonly nextOffset: number | null;
}

interface CursorPageResponse<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}

export function offsetOf(cursor: PageCursor | undefined): number {
  return typeof cursor === 'number' ? cursor : 0;
}

export function textCursorOf(cursor: PageCursor | undefined): string | undefined {
  return typeof cursor === 'string' ? cursor : undefined;
}

export function nextOf(next: PageCursor | null): PageCursor | undefined {
  return next ?? undefined;
}

export function offsetPage<T>(response: OffsetPageResponse<T>): Page<T, number> {
  return { items: response.items, next: response.nextOffset ?? undefined };
}

export function cursorPage<T>(response: CursorPageResponse<T>): Page<T, string> {
  return { items: response.items, next: response.nextCursor ?? undefined };
}
