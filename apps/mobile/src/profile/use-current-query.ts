import { searchableQuery } from './search-query';
import { useDebouncedValue } from './use-debounced-value';

export type CurrentQuery =
  | { readonly status: 'idle' }
  | { readonly status: 'typing' }
  | { readonly status: 'ready'; readonly query: string };

export function useCurrentQuery(input: string): CurrentQuery {
  const typed = searchableQuery(input);
  const searched = searchableQuery(useDebouncedValue(input));
  if (typed === undefined) {
    return { status: 'idle' };
  }

  if (searched !== typed) {
    return { status: 'typing' };
  }

  return { status: 'ready', query: searched };
}
