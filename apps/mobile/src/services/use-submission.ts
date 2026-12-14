import { useCallback, useRef, useState } from 'react';

export interface Submission {
  readonly busy: boolean;
  isRunning(): boolean;
  run(action: () => Promise<void>): Promise<void>;
}

export function useSubmission(): Submission {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (action: () => Promise<void>) => {
    if (running.current) {
      return;
    }

    running.current = true;
    setBusy(true);
    try {
      await action();
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  const isRunning = useCallback(() => running.current, []);

  return { busy, isRunning, run };
}
