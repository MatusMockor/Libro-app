import { useCallback, useRef, useState } from 'react';
import { useAppServices } from '../services/app-services-context';
import type { FinishedReading } from './library';

export interface RecentlyFinished {
  readonly readings: readonly FinishedReading[];
  readonly check: () => Promise<void>;
}

export function useRecentlyFinished(): RecentlyFinished {
  const { library } = useAppServices().reading;
  const [readings, setReadings] = useState<readonly FinishedReading[]>([]);
  const latestCheck = useRef(0);

  const check = useCallback(async () => {
    latestCheck.current += 1;
    const started = latestCheck.current;
    const outcome = await library.recentlyFinished();
    if (outcome.ok && started === latestCheck.current) {
      setReadings(outcome.value);
    }
  }, [library]);

  return { readings, check };
}
