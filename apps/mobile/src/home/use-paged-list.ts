import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import type { Outcome } from '../auth/outcome';
import type { Page } from './page';

export type PageLoader<T, C> = (cursor: C | undefined) => Promise<Outcome<Page<T, C>>>;

export type PagedListStatus = 'loading' | 'ready' | 'failed';

export interface PagedList<T> {
  readonly status: PagedListStatus;
  readonly items: readonly T[];
  readonly problem: ApiProblem | undefined;
  readonly moreProblem: ApiProblem | undefined;
  readonly hasMore: boolean;
  readonly loadingMore: boolean;
  readonly loadMore: () => void;
  readonly reload: () => Promise<void>;
  readonly retry: () => void;
}

interface ListState<T, C> {
  readonly source: PageLoader<T, C>;
  readonly generation: number;
  readonly status: PagedListStatus;
  readonly items: readonly T[];
  readonly next: C | undefined;
  readonly problem: ApiProblem | undefined;
  readonly moreProblem: ApiProblem | undefined;
  readonly loadingMore: boolean;
}

function initialState<T, C>(source: PageLoader<T, C>, generation = 0): ListState<T, C> {
  return {
    source,
    generation,
    status: 'loading',
    items: [],
    next: undefined,
    problem: undefined,
    moreProblem: undefined,
    loadingMore: false,
  };
}

export function usePagedList<T, C>(
  loadPage: PageLoader<T, C>,
  keyOf: (item: T) => string,
): PagedList<T> {
  const [stored, setStored] = useState<ListState<T, C>>(() => initialState(loadPage));
  const latest = useRef(0);
  const loadingMore = useRef(false);
  const state = stored.source === loadPage ? stored : initialState(loadPage);

  const reload = useCallback(async () => {
    latest.current += 1;
    const request = latest.current;
    const outcome = await loadPage(undefined);
    if (request !== latest.current) {
      return;
    }

    loadingMore.current = false;
    setStored(
      outcome.ok
        ? { ...initialState(loadPage, request), status: 'ready', ...firstPage(outcome.value) }
        : { ...initialState(loadPage, request), status: 'failed', problem: outcome.problem },
    );
  }, [loadPage]);

  useEffect(() => {
    void reload();

    return () => {
      latest.current += 1;
    };
  }, [reload]);

  const loadMore = useCallback(() => {
    const request = latest.current;
    const cursor = state.next;
    if (
      loadingMore.current ||
      state.status !== 'ready' ||
      cursor === undefined ||
      state.generation !== request
    ) {
      return;
    }

    loadingMore.current = true;
    setStored((current) => ({ ...current, loadingMore: true, moreProblem: undefined }));
    void loadPage(cursor).then((outcome) => {
      if (request !== latest.current) {
        return;
      }

      loadingMore.current = false;
      setStored((current) =>
        continues(current, loadPage, request, cursor) ? appended(current, outcome, keyOf) : current,
      );
    });
  }, [loadPage, keyOf, state.status, state.next, state.generation]);

  const retry = useCallback(() => {
    setStored(initialState(loadPage));
    void reload();
  }, [loadPage, reload]);

  return {
    status: state.status,
    items: state.items,
    problem: state.problem,
    moreProblem: state.moreProblem,
    hasMore: state.next !== undefined,
    loadingMore: state.loadingMore,
    loadMore,
    reload,
    retry,
  };
}

function firstPage<T, C>(page: Page<T, C>): Pick<ListState<T, C>, 'items' | 'next'> {
  return { items: page.items, next: page.next };
}

function continues<T, C>(
  current: ListState<T, C>,
  source: PageLoader<T, C>,
  generation: number,
  cursor: C,
): boolean {
  return current.source === source && current.generation === generation && current.next === cursor;
}

function appended<T, C>(
  current: ListState<T, C>,
  outcome: Outcome<Page<T, C>>,
  keyOf: (item: T) => string,
): ListState<T, C> {
  if (!outcome.ok) {
    return { ...current, loadingMore: false, moreProblem: outcome.problem };
  }

  const known = new Set(current.items.map(keyOf));
  const fresh = outcome.value.items.filter((item) => !known.has(keyOf(item)));

  return {
    ...current,
    loadingMore: false,
    items: [...current.items, ...fresh],
    next: outcome.value.next,
  };
}
