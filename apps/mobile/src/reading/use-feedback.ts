import { useCallback, useMemo, useState } from 'react';
import type { ApiProblem } from '../api';
import { t, type MessageKey } from '../i18n';
import { readingProblemMessage } from './reading-problems';

export interface Feedback {
  readonly message: string | undefined;
  readonly show: (key: MessageKey) => void;
  readonly showProblem: (problem: ApiProblem) => void;
  readonly clear: () => void;
}

export function useFeedback(): Feedback {
  const [key, setKey] = useState<MessageKey | undefined>(undefined);
  const show = useCallback((next: MessageKey) => {
    setKey(next);
  }, []);
  const showProblem = useCallback((problem: ApiProblem) => {
    setKey(readingProblemMessage(problem));
  }, []);
  const clear = useCallback(() => {
    setKey(undefined);
  }, []);

  return useMemo(
    () => ({ message: key === undefined ? undefined : t(key), show, showProblem, clear }),
    [key, show, showProblem, clear],
  );
}
