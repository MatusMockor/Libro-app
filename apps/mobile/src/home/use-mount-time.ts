import { useState } from 'react';

export function useMountTime(): number {
  const [now] = useState(() => Date.now());

  return now;
}
