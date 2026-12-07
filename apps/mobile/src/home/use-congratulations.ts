import { useMemo, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import type { Encouragements } from '../feed/encouragements';

interface CongratulationState {
  readonly done: ReadonlySet<string>;
  readonly pending: ReadonlySet<string>;
  readonly problems: ReadonlyMap<string, ApiProblem>;
}

export interface CongratulationControl {
  readonly isDone: (readingId: string) => boolean;
  readonly isPending: (readingId: string) => boolean;
  readonly problemOf: (readingId: string) => ApiProblem | undefined;
  readonly congratulate: (readingId: string) => void;
}

const EMPTY: CongratulationState = { done: new Set(), pending: new Set(), problems: new Map() };

export function useCongratulations(encouragements: Encouragements): CongratulationControl {
  const [state, setState] = useState<CongratulationState>(EMPTY);
  const pending = useRef(new Set<string>());

  return useMemo(
    () => ({
      isDone: (readingId) => state.done.has(readingId),
      isPending: (readingId) => state.pending.has(readingId),
      problemOf: (readingId) => state.problems.get(readingId),
      congratulate: (readingId) => {
        if (pending.current.has(readingId)) {
          return;
        }

        pending.current.add(readingId);
        setState((current) => ({
          ...current,
          pending: new Set(current.pending).add(readingId),
          problems: withoutKey(current.problems, readingId),
        }));
        void encouragements.congratulate(readingId).then((outcome) => {
          pending.current.delete(readingId);
          setState((current) => {
            const pendingNow = new Set(current.pending);
            pendingNow.delete(readingId);
            if (!outcome.ok) {
              return {
                ...current,
                pending: pendingNow,
                problems: new Map(current.problems).set(readingId, outcome.problem),
              };
            }

            return { ...current, pending: pendingNow, done: new Set(current.done).add(readingId) };
          });
        });
      },
    }),
    [state, encouragements],
  );
}

function withoutKey<K, V>(map: ReadonlyMap<K, V>, key: K): ReadonlyMap<K, V> {
  const next = new Map(map);
  next.delete(key);

  return next;
}
