import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

const ACTIVE: AppStateStatus = 'active';

export function useForegroundRefresh(refresh: () => void): void {
  const latest = useRef(refresh);

  useEffect(() => {
    latest.current = refresh;
  }, [refresh]);

  useEffect(() => {
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', (next) => {
      const returned = next === ACTIVE && previous !== ACTIVE;
      previous = next;
      if (returned) {
        latest.current();
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);
}
