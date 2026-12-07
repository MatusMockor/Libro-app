import { useEffect, useState } from 'react';
import type { ApiProblem } from '../api';
import { useAppServices } from '../services/app-services-context';
import type { BookSummary } from './profile-types';
import { searchableQuery } from './search-query';
import { useDebouncedValue } from './use-debounced-value';

export type BookSearchState =
  | { readonly status: 'idle' }
  | { readonly status: 'searching' }
  | { readonly status: 'found'; readonly books: readonly BookSummary[] }
  | { readonly status: 'failed'; readonly problem: ApiProblem };

interface SearchResult {
  readonly query: string;
  readonly state: BookSearchState;
}

export function useBookSearch(query: string): BookSearchState {
  const { profile } = useAppServices();
  const searched = searchableQuery(useDebouncedValue(query));
  const [result, setResult] = useState<SearchResult | undefined>(undefined);

  useEffect(() => {
    if (searched === undefined) {
      return;
    }

    let current = true;
    void profile.books.search(searched).then((outcome) => {
      if (!current) {
        return;
      }

      setResult({
        query: searched,
        state: outcome.ok
          ? { status: 'found', books: outcome.value }
          : { status: 'failed', problem: outcome.problem },
      });
    });

    return () => {
      current = false;
    };
  }, [profile, searched]);

  if (searched === undefined) {
    return { status: 'idle' };
  }

  if (result?.query !== searched) {
    return { status: 'searching' };
  }

  return result.state;
}
