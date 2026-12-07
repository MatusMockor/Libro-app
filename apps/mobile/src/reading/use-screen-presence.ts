import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

export function useScreenPresence(): () => boolean {
  const focused = useIsFocused();
  const present = useRef(false);

  useEffect(() => {
    present.current = focused;

    return () => {
      present.current = false;
    };
  }, [focused]);

  return useCallback(() => present.current, []);
}
