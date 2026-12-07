import { useCallback, useRef, useState } from 'react';
import type { ApiProblem } from '../api';
import { useAppServices } from '../services/app-services-context';
import type { FinishedReading } from './library';

export interface RecentlyFinished {
  readonly readings: readonly FinishedReading[];
  readonly problem: ApiProblem | undefined;
  readonly check: () => Promise<void>;
}

export function useRecentlyFinished(): RecentlyFinished {
  const { library } = useAppServices().reading;
  const [readings, setReadings] = useState<readonly FinishedReading[]>([]);
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);
  const latestCheck = useRef(0);

  const check = useCallback(async () => {
    latestCheck.current += 1;
    const started = latestCheck.current;
    const outcome = await library.recentlyFinished();
    if (started !== latestCheck.current) {
      return;
    }

    if (!outcome.ok) {
      setProblem(outcome.problem);

      return;
    }

    setProblem(undefined);
    setReadings(outcome.value);
  }, [library]);

  return { readings, problem, check };
}
