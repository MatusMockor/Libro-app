import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

export function useRefreshOnReturn(refresh: () => Promise<void>): void {
  const latest = useRef(refresh);
  const focusedBefore = useRef(false);

  useEffect(() => {
    latest.current = refresh;
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      if (!focusedBefore.current) {
        focusedBefore.current = true;
        return;
      }

      void latest.current();
    }, []),
  );
}
