import { useCallback, useState } from 'react';

export interface PullToRefresh {
  readonly refreshing: boolean;
  readonly onRefresh: () => void;
}

export function usePullToRefresh(refresh: () => Promise<void>): PullToRefresh {
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void refresh().finally(() => {
      setRefreshing(false);
    });
  }, [refresh]);

  return { refreshing, onRefresh };
}
