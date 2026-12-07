import { useCallback, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import type { Outcome } from '../auth/outcome';
import type { BookPage, BookSummary } from './reading-types';

export type BookList =
  | { readonly status: 'loading' }
  | {
      readonly status: 'ready';
      readonly items: readonly BookSummary[];
      readonly nextOffset: number | null;
      readonly loadingMore: boolean;
      readonly moreProblem: ApiProblem | undefined;
    }
  | { readonly status: 'failed'; readonly problem: ApiProblem };

export type PageLoader = (offset: number) => Promise<Outcome<BookPage>>;

export interface PagedBooks {
  readonly list: BookList | undefined;
  readonly load: (loader: PageLoader) => Promise<void>;
  readonly loadMore: () => Promise<void>;
}

const LOADING: BookList = { status: 'loading' };

export function usePagedBooks(): PagedBooks {
  const [list, setList] = useState<BookList | undefined>(undefined);
  const generation = useRef(0);
  const loader = useRef<PageLoader | undefined>(undefined);
  const pendingMore = useRef<string | undefined>(undefined);

  const load = useCallback(async (next: PageLoader) => {
    generation.current += 1;
    const started = generation.current;
    loader.current = next;
    setList(LOADING);
    const outcome = await next(0);
    if (started === generation.current) {
      setList(firstPageOf(outcome));
    }
  }, []);

  const loadMore = useCallback(async () => {
    const load = loader.current;
    if (list?.status !== 'ready' || list.nextOffset === null || load === undefined) {
      return;
    }

    const started = generation.current;
    const offset = list.nextOffset;
    const request = `${String(started)}/${String(offset)}`;
    if (pendingMore.current === request) {
      return;
    }

    pendingMore.current = request;
    setList({ ...list, loadingMore: true, moreProblem: undefined });
    const outcome = await load(offset);
    if (pendingMore.current === request) {
      pendingMore.current = undefined;
    }

    if (started !== generation.current) {
      return;
    }

    setList((current) => {
      if (current?.status !== 'ready' || current.nextOffset !== offset) {
        return current;
      }

      if (!outcome.ok) {
        return { ...current, loadingMore: false, moreProblem: outcome.problem };
      }

      return {
        ...current,
        items: [...current.items, ...outcome.value.items],
        nextOffset: outcome.value.nextOffset,
        loadingMore: false,
      };
    });
  }, [list]);

  return { list, load, loadMore };
}

function firstPageOf(outcome: Outcome<BookPage>): BookList {
  if (!outcome.ok) {
    return { status: 'failed', problem: outcome.problem };
  }

  return {
    status: 'ready',
    items: outcome.value.items,
    nextOffset: outcome.value.nextOffset,
    loadingMore: false,
    moreProblem: undefined,
  };
}
