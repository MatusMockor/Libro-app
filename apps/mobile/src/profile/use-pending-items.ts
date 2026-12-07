import { useCallback, useRef, useState } from 'react';

export interface PendingItems {
  isPending(id: string): boolean;
  run(id: string, action: () => Promise<void>): Promise<void>;
}

export function usePendingItems(): PendingItems {
  const running = useRef(new Set<string>());
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());

  const run = useCallback(async (id: string, action: () => Promise<void>) => {
    if (running.current.has(id)) {
      return;
    }

    running.current.add(id);
    setPending(new Set(running.current));
    try {
      await action();
    } finally {
      running.current.delete(id);
      setPending(new Set(running.current));
    }
  }, []);

  const isPending = useCallback((id: string) => pending.has(id), [pending]);

  return { isPending, run };
}
