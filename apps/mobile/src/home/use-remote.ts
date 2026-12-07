import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import type { Outcome } from '../auth/outcome';

export type RemoteState<T> =
  | { readonly status: 'loading' }
  | { readonly status: 'loaded'; readonly value: T }
  | { readonly status: 'failed'; readonly problem: ApiProblem };

export interface Remote<T> {
  readonly state: RemoteState<T>;
  readonly reload: () => Promise<void>;
  readonly retry: () => void;
}

interface Loaded<T> {
  readonly source: () => Promise<Outcome<T>>;
  readonly state: RemoteState<T>;
}

const LOADING = { status: 'loading' } as const;

export function useRemote<T>(load: () => Promise<Outcome<T>>): Remote<T> {
  const [loaded, setLoaded] = useState<Loaded<T> | undefined>(undefined);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    latest.current += 1;
    const request = latest.current;
    const outcome = await load();
    if (request !== latest.current) {
      return;
    }

    setLoaded({
      source: load,
      state: outcome.ok
        ? { status: 'loaded', value: outcome.value }
        : { status: 'failed', problem: outcome.problem },
    });
  }, [load]);

  useEffect(() => {
    void reload();

    return () => {
      latest.current += 1;
    };
  }, [reload]);

  const retry = useCallback(() => {
    setLoaded({ source: load, state: LOADING });
    void reload();
  }, [load, reload]);

  const state = loaded?.source === load ? loaded.state : LOADING;

  return { state, reload, retry };
}
