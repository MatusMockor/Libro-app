import type { Outcome } from '../auth/outcome';

export interface Page<T, C> {
  readonly items: readonly T[];
  readonly next: C | undefined;
}

export function mapOutcome<T, U>(outcome: Outcome<T>, map: (value: T) => U): Outcome<U> {
  if (!outcome.ok) {
    return outcome;
  }

  return { ok: true, value: map(outcome.value) };
}

interface OffsetPageResponse<T> {
  readonly items: readonly T[];
  readonly nextOffset: number | null;
}

interface CursorPageResponse<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}

export function offsetPage<T>(response: OffsetPageResponse<T>): Page<T, number> {
  return { items: response.items, next: response.nextOffset ?? undefined };
}

export function cursorPage<T>(response: CursorPageResponse<T>): Page<T, string> {
  return { items: response.items, next: response.nextCursor ?? undefined };
}
