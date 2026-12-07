import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import { succeeded, type Outcome } from '../auth/outcome';
import { isNotFound, PROFILE_NOT_FOUND, type NotFoundCodes } from './not-found';
import { useForegroundRefresh } from './use-foreground-refresh';
import type { Page, PageCursor, PageLoader } from './paging';

export type PagedListFailure = 'refresh' | 'more';

export interface PagedList<T> {
  readonly status: 'loading' | 'loaded' | 'failed';
  readonly items: readonly T[];
  readonly problem: ApiProblem | undefined;
  readonly failure: PagedListFailure | undefined;
  readonly hasMore: boolean;
  readonly loadingMore: boolean;
  readonly loadMore: () => Promise<void>;
  readonly reload: () => Promise<void>;
  readonly refresh: () => Promise<void>;
  readonly retry: () => void;
  readonly retryFailed: () => Promise<void>;
}

export interface PagedListOptions {
  readonly notFound?: NotFoundCodes;
}

interface ListState<T, C> {
  readonly loader: PageLoader<T, C>;
  readonly status: 'loading' | 'loaded' | 'failed';
  readonly items: readonly T[];
  readonly next: C | undefined;
  readonly problem: ApiProblem | undefined;
  readonly failure: PagedListFailure | undefined;
  readonly loadingMore: boolean;
}

interface Loaded<T, C> {
  readonly items: readonly T[];
  readonly next: C | undefined;
  readonly pages: number;
}

function initialOf<T, C>(loader: PageLoader<T, C>): ListState<T, C> {
  return {
    loader,
    status: 'loading',
    items: [],
    next: undefined,
    problem: undefined,
    failure: undefined,
    loadingMore: false,
  };
}

export function usePagedList<T, C = PageCursor>(
  loader: PageLoader<T, C>,
  idOf: (item: T) => string,
  options: PagedListOptions = {},
): PagedList<T> {
  const notFound = options.notFound ?? PROFILE_NOT_FOUND;
  const [stored, setState] = useState<ListState<T, C>>(() => initialOf(loader));
  const state = stored.loader === loader ? stored : initialOf(loader);
  const latest = useRef(0);
  const loadedPages = useRef<{ readonly loader: PageLoader<T, C>; pages: number }>({
    loader,
    pages: 0,
  });
  const nextCursor = useRef<C | undefined>(undefined);
  const loadingMore = useRef(false);
  const idOfItem = useRef(idOf);

  useEffect(() => {
    idOfItem.current = idOf;
  }, [idOf]);

  const load = useCallback(
    async (pages: number) => {
      latest.current += 1;
      const request = latest.current;
      loadingMore.current = false;
      nextCursor.current = undefined;
      setState((current) => ({
        ...(current.loader === loader ? current : initialOf(loader)),
        next: undefined,
        loadingMore: false,
      }));
      const outcome = await loadRange(loader, pages, {
        idOf: (item) => idOfItem.current(item),
        isCurrent: () => request === latest.current,
      });
      if (request !== latest.current) {
        return;
      }

      if (!outcome.ok) {
        setState((current) => failedRefresh(current, outcome.problem, notFound));

        return;
      }

      nextCursor.current = outcome.value.next;
      loadedPages.current = { loader, pages: outcome.value.pages };
      setState({
        loader,
        status: 'loaded',
        items: outcome.value.items,
        next: outcome.value.next,
        problem: undefined,
        failure: undefined,
        loadingMore: false,
      });
    },
    [loader, notFound],
  );

  const reload = useCallback(() => load(1), [load]);

  const loadMore = useCallback(async () => {
    const cursor = nextCursor.current;
    if (cursor === undefined || loadingMore.current) {
      return;
    }

    loadingMore.current = true;
    const request = latest.current;
    setState((current) => ({
      ...current,
      loadingMore: true,
      problem: undefined,
      failure: undefined,
    }));
    const outcome = await loader(cursor);
    if (request !== latest.current) {
      return;
    }

    loadingMore.current = false;
    if (!outcome.ok && isNotFound(outcome.problem, notFound)) {
      nextCursor.current = undefined;
      loadedPages.current = { loader, pages: 0 };
      setState((current) =>
        failedRefresh({ ...current, next: undefined }, outcome.problem, notFound),
      );

      return;
    }

    if (!outcome.ok) {
      setState((current) => ({
        ...current,
        loadingMore: false,
        problem: outcome.problem,
        failure: 'more',
      }));

      return;
    }

    nextCursor.current = outcome.value.next;
    loadedPages.current.pages += 1;
    setState((current) => ({
      ...current,
      items: appendNew(current.items, outcome.value.items, idOfItem.current),
      next: outcome.value.next,
      loadingMore: false,
    }));
  }, [loader, notFound]);

  const focused = useRef(false);
  const refresh = useCallback(() => {
    const loaded = loadedPages.current;

    return load(loaded.loader === loader ? Math.max(1, loaded.pages) : 1);
  }, [load, loader]);

  const retry = useCallback(() => {
    loadedPages.current = { loader, pages: 0 };
    setState(initialOf(loader));
    void load(1);
  }, [load, loader]);

  const retryFailed = useCallback(
    () => (state.failure === 'more' ? loadMore() : reload()),
    [state.failure, loadMore, reload],
  );

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      void refresh();

      return () => {
        focused.current = false;
        latest.current += 1;
        loadingMore.current = false;
      };
    }, [refresh]),
  );

  useForegroundRefresh(() => {
    if (focused.current) {
      void refresh();
    }
  });

  return {
    status: state.status,
    items: state.items,
    problem: state.problem,
    failure: state.failure,
    hasMore: state.next !== undefined,
    loadingMore: state.loadingMore,
    loadMore,
    reload,
    refresh,
    retry,
    retryFailed,
  };
}

interface RangeRequest<T> {
  readonly idOf: (item: T) => string;
  readonly isCurrent: () => boolean;
}

async function loadRange<T, C>(
  loader: PageLoader<T, C>,
  pages: number,
  request: RangeRequest<T>,
): Promise<Outcome<Loaded<T, C>>> {
  const first = await loader(undefined);
  if (!first.ok) {
    return first;
  }

  return following(loader, pages, request, pageOf(first.value));
}

async function following<T, C>(
  loader: PageLoader<T, C>,
  pages: number,
  request: RangeRequest<T>,
  loaded: Loaded<T, C>,
): Promise<Outcome<Loaded<T, C>>> {
  if (loaded.pages >= pages || loaded.next === undefined || !request.isCurrent()) {
    return succeeded(loaded);
  }

  const outcome = await loader(loaded.next);
  if (!outcome.ok) {
    return outcome;
  }

  return following(loader, pages, request, {
    items: appendNew(loaded.items, outcome.value.items, request.idOf),
    next: outcome.value.next,
    pages: loaded.pages + 1,
  });
}

function pageOf<T, C>(page: Page<T, C>): Loaded<T, C> {
  return { items: page.items, next: page.next, pages: 1 };
}

function appendNew<T>(
  items: readonly T[],
  added: readonly T[],
  idOf: (item: T) => string,
): readonly T[] {
  const seen = new Set(items.map(idOf));

  return [...items, ...added.filter((item) => !seen.has(idOf(item)))];
}

function failedRefresh<T, C>(
  current: ListState<T, C>,
  problem: ApiProblem,
  notFound: NotFoundCodes,
): ListState<T, C> {
  if (current.status === 'loaded' && !isNotFound(problem, notFound)) {
    return { ...current, problem, failure: 'refresh', loadingMore: false };
  }

  return {
    ...current,
    status: 'failed',
    items: [],
    problem,
    failure: 'refresh',
    loadingMore: false,
  };
}
