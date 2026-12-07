import { useCallback, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import type { Outcome } from '../auth/outcome';
import { useAppServices } from '../services/app-services-context';
import type { ReadingSession } from './reading-types';

export type OpenSessionState =
  | { readonly kind: 'checking' }
  | { readonly kind: 'none' }
  | { readonly kind: 'open'; readonly session: ReadingSession }
  | { readonly kind: 'failed'; readonly problem: ApiProblem };

export interface OpenSession {
  readonly state: OpenSessionState;
  readonly check: () => Promise<OpenSessionState | undefined>;
}

export function useOpenSession(): OpenSession {
  const { reading } = useAppServices();
  const [state, setState] = useState<OpenSessionState>({ kind: 'checking' });
  const latestCheck = useRef(0);

  const check = useCallback(async () => {
    latestCheck.current += 1;
    const started = latestCheck.current;
    setState((current) => (current.kind === 'failed' ? { kind: 'checking' } : current));
    const outcome = await reading.sessions.current();
    if (started !== latestCheck.current) {
      return undefined;
    }

    const next = stateOf(outcome);
    setState(next);

    return next;
  }, [reading]);

  return { state, check };
}

function stateOf(outcome: Outcome<ReadingSession | undefined>): OpenSessionState {
  if (!outcome.ok) {
    return { kind: 'failed', problem: outcome.problem };
  }

  return outcome.value === undefined ? { kind: 'none' } : { kind: 'open', session: outcome.value };
}
