import { useCallback, useState } from 'react';
import type { ApiProblem } from '../api';
import { useAppServices } from '../services/app-services-context';
import type { ReadingSession } from './reading-types';

export type OpenSessionState =
  | { readonly kind: 'checking' }
  | { readonly kind: 'none' }
  | { readonly kind: 'open'; readonly session: ReadingSession }
  | { readonly kind: 'failed'; readonly problem: ApiProblem };

export interface OpenSession {
  readonly state: OpenSessionState;
  readonly check: () => Promise<void>;
  readonly retry: () => void;
}

export function useOpenSession(): OpenSession {
  const { reading } = useAppServices();
  const [state, setState] = useState<OpenSessionState>({ kind: 'checking' });

  const check = useCallback(async () => {
    const outcome = await reading.sessions.current();
    if (!outcome.ok) {
      setState({ kind: 'failed', problem: outcome.problem });

      return;
    }

    setState(
      outcome.value === undefined ? { kind: 'none' } : { kind: 'open', session: outcome.value },
    );
  }, [reading]);

  const retry = useCallback(() => {
    setState({ kind: 'checking' });
    void check();
  }, [check]);

  return { state, check, retry };
}
