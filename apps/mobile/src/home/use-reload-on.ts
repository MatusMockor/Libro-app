import { useEffect, useRef } from 'react';

export function useReloadOn(trigger: number, reload: () => Promise<void>): void {
  const seen = useRef(trigger);

  useEffect(() => {
    if (seen.current === trigger) {
      return;
    }

    seen.current = trigger;
    void reload();
  }, [trigger, reload]);
}
