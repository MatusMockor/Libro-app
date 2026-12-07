import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import type { PageCursor, PageLoader } from './paging';

export interface PagedList<T> {
  readonly status: 'loading' | 'loaded' | 'failed';
  readonly items: readonly T[];
  readonly problem: ApiProblem | undefined;
  readonly hasMore: boolean;
  readonly loadingMore: boolean;
  readonly loadMore: () => Promise<void>;
  readonly reload: () => Promise<void>;
  readonly update: (change: (items: readonly T[]) => readonly T[]) => void;
}

interface ListState<T> {
  readonly status: 'loading' | 'loaded' | 'failed';
  readonly items: readonly T[];
  readonly next: PageCursor | undefined;
  readonly problem: ApiProblem | undefined;
  readonly loadingMore: boolean;
}

const INITIAL = {
  status: 'loading',
  items: [],
  next: undefined,
  problem: undefined,
  loadingMore: false,
} as const;

export function usePagedList<T>(loader: PageLoader<T>): PagedList<T> {
  const [state, setState] = useState<ListState<T>>(INITIAL);
  const latest = useRef(0);
  const nextCursor = useRef<PageCursor | undefined>(undefined);
  const loadingMore = useRef(false);

  const reload = useCallback(async () => {
    latest.current += 1;
    const request = latest.current;
    loadingMore.current = false;
    const outcome = await loader(undefined);
    if (request !== latest.current) {
      return;
    }

    if (!outcome.ok) {
      setState((current) => ({
        ...current,
        status: current.status === 'loaded' ? 'loaded' : 'failed',
        problem: outcome.problem,
        loadingMore: false,
      }));

      return;
    }

    nextCursor.current = outcome.value.next;
    setState({
      status: 'loaded',
      items: outcome.value.items,
      next: outcome.value.next,
      problem: undefined,
      loadingMore: false,
    });
  }, [loader]);

  const loadMore = useCallback(async () => {
    const cursor = nextCursor.current;
    if (cursor === undefined || loadingMore.current) {
      return;
    }

    loadingMore.current = true;
    const request = latest.current;
    setState((current) => ({ ...current, loadingMore: true, problem: undefined }));
    const outcome = await loader(cursor);
    if (request !== latest.current) {
      return;
    }

    loadingMore.current = false;
    if (!outcome.ok) {
      setState((current) => ({ ...current, loadingMore: false, problem: outcome.problem }));

      return;
    }

    nextCursor.current = outcome.value.next;
    setState((current) => ({
      ...current,
      items: [...current.items, ...outcome.value.items],
      next: outcome.value.next,
      loadingMore: false,
    }));
  }, [loader]);

  const update = useCallback((change: (items: readonly T[]) => readonly T[]) => {
    setState((current) => ({ ...current, items: change(current.items) }));
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return {
    status: state.status,
    items: state.items,
    problem: state.problem,
    hasMore: state.next !== undefined,
    loadingMore: state.loadingMore,
    loadMore,
    reload,
    update,
  };
}
