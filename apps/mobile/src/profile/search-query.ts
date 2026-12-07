export const MIN_SEARCH_LENGTH = 2;
export const PROFILE_QUERY_MAX_LENGTH = 50;
export const BOOK_QUERY_MAX_LENGTH = 100;

export function searchableQuery(query: string): string | undefined {
  const trimmed = query.trim();

  return Array.from(trimmed).length < MIN_SEARCH_LENGTH ? undefined : trimmed;
}
