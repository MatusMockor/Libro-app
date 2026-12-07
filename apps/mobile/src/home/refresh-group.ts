import { useEffect, useMemo, useRef } from 'react';

export type Reload = () => Promise<void>;

export interface RefreshGroup {
  readonly register: (reload: Reload) => () => void;
  readonly refreshAll: () => Promise<void>;
}

export function useRefreshGroup(): RefreshGroup {
  const members = useRef(new Set<Reload>());

  return useMemo(
    () => ({
      register: (reload: Reload) => {
        members.current.add(reload);

        return () => {
          members.current.delete(reload);
        };
      },
      refreshAll: async () => {
        await Promise.all(Array.from(members.current, (reload) => reload()));
      },
    }),
    [],
  );
}

export function useRefreshMember(group: RefreshGroup, reload: Reload): void {
  useEffect(() => group.register(reload), [group, reload]);
}
