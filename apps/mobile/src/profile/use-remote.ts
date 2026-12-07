import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import type { Outcome } from '../auth/outcome';
import { isNotFound } from './not-found';

export type RemoteState<T> =
  | { readonly status: 'loading' }
  | { readonly status: 'loaded'; readonly value: T }
  | { readonly status: 'failed'; readonly problem: ApiProblem };

export interface Remote<T> {
  readonly state: RemoteState<T>;
  readonly reload: () => Promise<void>;
  readonly replace: (value: T) => void;
}

export function useRemote<T>(load: () => Promise<Outcome<T>>): Remote<T> {
  const [state, setState] = useState<RemoteState<T>>({ status: 'loading' });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    latest.current += 1;
    const request = latest.current;
    const outcome = await load();
    if (request !== latest.current) {
      return;
    }

    setState((current) => nextState(current, outcome));
  }, [load]);

  const replace = useCallback((value: T) => {
    latest.current += 1;
    setState({ status: 'loaded', value });
  }, []);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return { state, reload, replace };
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
