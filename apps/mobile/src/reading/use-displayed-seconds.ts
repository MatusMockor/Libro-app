import { useEffect, useState } from 'react';
import { useAppServices } from '../services/app-services-context';
import type { ReadingSession } from './reading-types';

const TICK_MS = 1000;
const MS_PER_SECOND = 1000;

export function useDisplayedSeconds(session: ReadingSession, receivedAt: number): number {
  const { clock } = useAppServices().reading;
  const [now, setNow] = useState(receivedAt);
  const running = session.status === 'active';

  useEffect(() => {
    if (!running) {
      return;
    }

    const timer = setInterval(() => {
      setNow(clock.now());
    }, TICK_MS);

    return () => {
      clearInterval(timer);
    };
  }, [running, clock]);

  if (!running) {
    return session.activeSeconds;
  }

  return session.activeSeconds + Math.max(0, Math.floor((now - receivedAt) / MS_PER_SECOND));
}
