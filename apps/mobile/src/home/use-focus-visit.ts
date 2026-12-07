import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

export type StillHere = () => boolean;

export function useFocusVisit(): () => StillHere {
  const visit = useRef(0);
  const focused = useRef(false);

  useFocusEffect(
    useCallback(() => {
      visit.current += 1;
      focused.current = true;

      return () => {
        focused.current = false;
      };
    }, []),
  );

  return useCallback(() => {
    const started = visit.current;

    return () => focused.current && visit.current === started;
  }, []);
}
