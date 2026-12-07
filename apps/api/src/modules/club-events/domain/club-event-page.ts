export const CLUB_EVENT_TIMES = ['upcoming', 'past'] as const;

export type ClubEventTime = (typeof CLUB_EVENT_TIMES)[number];

export const CLUB_EVENT_PAGE_MAX_OFFSET = 1000;

export const CLUB_EVENT_PAGE_MAX_LIMIT = 50;

export const CLUB_EVENT_PAGE_DEFAULT_LIMIT = 20;

export interface OffsetPageQuery {
  readonly limit: number;
  readonly offset: number;
}

export interface OffsetPage<TItem> {
  readonly items: readonly TItem[];
  readonly nextOffset: number | null;
}

export function lookahead(query: OffsetPageQuery): OffsetPageQuery {
  return { ...query, limit: query.limit + 1 };
}

export function offsetPageOf<TItem>(
  found: readonly TItem[],
  { limit, offset }: OffsetPageQuery,
): OffsetPage<TItem> {
  const nextOffset = offset + limit;
  const hasNextPage = found.length > limit && nextOffset <= CLUB_EVENT_PAGE_MAX_OFFSET;

  return { items: found.slice(0, limit), nextOffset: hasNextPage ? nextOffset : null };
}
