import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import type { Outcome } from '../auth/outcome';
import { useAppServices } from '../services/app-services-context';
import type { BookPage, BookSummary } from './reading-types';

export type BookList =
  | { readonly status: 'loading' }
  | {
      readonly status: 'ready';
      readonly items: readonly BookSummary[];
      readonly nextOffset: number | null;
      readonly moreProblem?: ApiProblem;
    }
  | { readonly status: 'failed'; readonly problem: ApiProblem };

export interface BookPicker {
  readonly shelf: BookList;
  readonly results: BookList | undefined;
  readonly search: (query: string) => Promise<void>;
  readonly loadMore: () => Promise<void>;
  readonly retryShelf: () => void;
}

const LOADING: BookList = { status: 'loading' };

export function useBookPicker(): BookPicker {
  const { reading } = useAppServices();
  const [shelf, setShelf] = useState<BookList>(LOADING);
  const [results, setResults] = useState<BookList | undefined>(undefined);
  const [query, setQuery] = useState('');
  const [shelfAttempt, setShelfAttempt] = useState(0);
  const searchGeneration = useRef(0);
  const loadingMore = useRef(false);

  useEffect(() => {
    let current = true;
    void reading.books.readingShelf().then((outcome) => {
      if (current) {
        setShelf(listOf(outcome));
      }
    });

    return () => {
      current = false;
    };
  }, [reading, shelfAttempt]);

  const search = useCallback(
    async (next: string) => {
      searchGeneration.current += 1;
      const generation = searchGeneration.current;
      setQuery(next);
      setResults(LOADING);
      const outcome = await reading.books.search(next, 0);
      if (generation === searchGeneration.current) {
        setResults(listOf(outcome));
      }
    },
    [reading],
  );

  const loadMore = useCallback(async () => {
    if (results?.status !== 'ready' || results.nextOffset === null || loadingMore.current) {
      return;
    }

    const generation = searchGeneration.current;
    loadingMore.current = true;
    const outcome = await reading.books.search(query, results.nextOffset);
    loadingMore.current = false;
    if (generation !== searchGeneration.current) {
      return;
    }

    if (!outcome.ok) {
      setResults({ ...results, moreProblem: outcome.problem });

      return;
    }

    setResults({
      status: 'ready',
      items: [...results.items, ...outcome.value.items],
      nextOffset: outcome.value.nextOffset,
    });
  }, [reading, query, results]);

  const retryShelf = useCallback(() => {
    setShelf(LOADING);
    setShelfAttempt((attempt) => attempt + 1);
  }, []);

  return { shelf, results, search, loadMore, retryShelf };
}

function listOf(outcome: Outcome<BookPage>): BookList {
  if (!outcome.ok) {
    return { status: 'failed', problem: outcome.problem };
  }

  return { status: 'ready', items: outcome.value.items, nextOffset: outcome.value.nextOffset };
}
