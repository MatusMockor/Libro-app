import { useCallback, useEffect, useState } from 'react';
import type { ApiProblem } from '../api';
import { useAppServices } from '../services/app-services-context';
import type { ReadingTree, SavedReview } from './reading-types';

export type FinishedReadingView =
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed'; readonly problem: ApiProblem }
  | { readonly kind: 'notFinished' }
  | {
      readonly kind: 'ready';
      readonly tree: ReadingTree;
      readonly review: SavedReview | undefined;
    };

export interface FinishedReading {
  readonly view: FinishedReadingView;
  readonly retry: () => void;
}

export function useFinishedReading(readingId: string): FinishedReading {
  const { trees, completion } = useAppServices().reading;
  const [view, setView] = useState<FinishedReadingView>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void Promise.all([trees.treeOf(readingId), completion.savedReview(readingId)]).then(
      ([tree, review]) => {
        if (!current) {
          return;
        }

        if (!tree.ok) {
          setView({ kind: 'failed', problem: tree.problem });

          return;
        }

        if (!tree.value.finished) {
          setView({ kind: 'notFinished' });

          return;
        }

        if (!review.ok) {
          setView({ kind: 'failed', problem: review.problem });

          return;
        }

        setView({ kind: 'ready', tree: tree.value, review: review.value });
      },
    );

    return () => {
      current = false;
    };
  }, [trees, completion, readingId, attempt]);

  const retry = useCallback(() => {
    setView({ kind: 'loading' });
    setAttempt((count) => count + 1);
  }, []);

  return { view, retry };
}
