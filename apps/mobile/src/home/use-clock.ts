import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

const MAX_TIMER_MS = 2_147_483_647;

export function useClock(deadline: number | undefined): number {
  const [now, setNow] = useState(() => Date.now());

  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
    }, []),
  );

  useEffect(() => {
    if (deadline === undefined) {
      return undefined;
    }

    const wait = deadline - Date.now();
    if (wait < 0 || wait > MAX_TIMER_MS) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setNow(Date.now());
    }, wait + 1);

    return () => {
      clearTimeout(timer);
    };
  }, [deadline]);

  return now;
}
