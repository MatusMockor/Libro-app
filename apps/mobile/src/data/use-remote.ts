import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import type { Outcome } from '../auth/outcome';
import { isNotFound, PROFILE_NOT_FOUND, type NotFoundCodes } from './not-found';
import { useForegroundRefresh } from './use-foreground-refresh';

export type RemoteState<T> =
  | { readonly status: 'loading' }
  | { readonly status: 'loaded'; readonly value: T }
  | { readonly status: 'failed'; readonly problem: ApiProblem };

export interface Remote<T> {
  readonly state: RemoteState<T>;
  readonly refreshProblem: ApiProblem | undefined;
  readonly reload: () => Promise<void>;
  readonly retry: () => void;
  readonly replace: (value: T) => void;
  readonly update: (change: (value: T) => T) => void;
}

type Loader<T> = () => Promise<Outcome<T>>;

export interface RemoteOptions {
  readonly notFound?: NotFoundCodes;
}

interface OwnedState<T> {
  readonly load: Loader<T>;
  readonly state: RemoteState<T>;
  readonly refreshProblem: ApiProblem | undefined;
}

const LOADING = { status: 'loading' } as const;

export function useRemote<T>(load: Loader<T>, options: RemoteOptions = {}): Remote<T> {
  const notFound = options.notFound ?? PROFILE_NOT_FOUND;
  const [owned, setOwned] = useState<OwnedState<T>>(() => ownedBy(load, LOADING));
  const current = owned.load === load ? owned : ownedBy(load, LOADING);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    latest.current += 1;
    const request = latest.current;
    const outcome = await load();
    if (request !== latest.current) {
      return;
    }

    setOwned((stored) =>
      nextState(stored.load === load ? stored : ownedBy(load, LOADING), outcome, notFound),
    );
  }, [load, notFound]);

  const retry = useCallback(() => {
    setOwned(ownedBy(load, LOADING));
    void reload();
  }, [load, reload]);

  const replace = useCallback(
    (value: T) => {
      latest.current += 1;
      setOwned(ownedBy(load, { status: 'loaded', value }));
    },
    [load],
  );

  const update = useCallback(
    (change: (value: T) => T) => {
      latest.current += 1;
      setOwned((stored) =>
        stored.load === load && stored.state.status === 'loaded'
          ? { ...stored, state: { status: 'loaded', value: change(stored.state.value) } }
          : stored,
      );
    },
    [load],
  );

  const focused = useRef(false);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      void reload();

      return () => {
        focused.current = false;
        latest.current += 1;
      };
    }, [reload]),
  );

  useForegroundRefresh(() => {
    if (focused.current) {
      void reload();
    }
  });

  return {
    state: current.state,
    refreshProblem: current.refreshProblem,
    reload,
    retry,
    replace,
    update,
  };
}

function ownedBy<T>(load: Loader<T>, state: RemoteState<T>): OwnedState<T> {
  return { load, state, refreshProblem: undefined };
}

function nextState<T>(
  current: OwnedState<T>,
  outcome: Outcome<T>,
  notFound: NotFoundCodes,
): OwnedState<T> {
  if (outcome.ok) {
    return ownedBy(current.load, { status: 'loaded', value: outcome.value });
  }

  if (current.state.status === 'loaded' && !isNotFound(outcome.problem, notFound)) {
    return { ...current, refreshProblem: outcome.problem };
  }

  return ownedBy(current.load, { status: 'failed', problem: outcome.problem });
}
