import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import type { Outcome } from '../auth/outcome';
import { isNotFound } from './not-found';
import { useForegroundRefresh } from './use-foreground-refresh';

export type RemoteState<T> =
  | { readonly status: 'loading' }
  | { readonly status: 'loaded'; readonly value: T }
  | { readonly status: 'failed'; readonly problem: ApiProblem };

export interface Remote<T> {
  readonly state: RemoteState<T>;
  readonly reload: () => Promise<void>;
  readonly retry: () => void;
  readonly replace: (value: T) => void;
  readonly update: (change: (value: T) => T) => void;
}

type Loader<T> = () => Promise<Outcome<T>>;

interface OwnedState<T> {
  readonly load: Loader<T>;
  readonly state: RemoteState<T>;
}

const LOADING = { status: 'loading' } as const;

export function useRemote<T>(load: Loader<T>): Remote<T> {
  const [owned, setOwned] = useState<OwnedState<T>>({ load, state: LOADING });
  const state = owned.load === load ? owned.state : LOADING;
  const latest = useRef(0);

  const reload = useCallback(async () => {
    latest.current += 1;
    const request = latest.current;
    const outcome = await load();
    if (request !== latest.current) {
      return;
    }

    setOwned((current) => ({
      load,
      state: nextState(current.load === load ? current.state : LOADING, outcome),
    }));
  }, [load]);

  const retry = useCallback(() => {
    setOwned({ load, state: LOADING });
    void reload();
  }, [load, reload]);

  const replace = useCallback(
    (value: T) => {
      latest.current += 1;
      setOwned({ load, state: { status: 'loaded', value } });
    },
    [load],
  );

  const update = useCallback(
    (change: (value: T) => T) => {
      latest.current += 1;
      setOwned((current) =>
        current.load === load && current.state.status === 'loaded'
          ? { load, state: { status: 'loaded', value: change(current.state.value) } }
          : current,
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

  return { state, reload, retry, replace, update };
}

function nextState<T>(current: RemoteState<T>, outcome: Outcome<T>): RemoteState<T> {
  if (outcome.ok) {
    return { status: 'loaded', value: outcome.value };
  }

  if (current.status === 'loaded' && !isNotFound(outcome.problem)) {
    return current;
  }

  return { status: 'failed', problem: outcome.problem };
}
