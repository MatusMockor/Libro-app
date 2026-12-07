import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useLayoutEffect, useRef } from 'react';

export type StillHere = () => boolean;

export function useFocusVisit(): () => StillHere {
  const navigation = useNavigation();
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

  useLayoutEffect(
    () => () => {
      visit.current += 1;
      focused.current = false;
    },
    [],
  );

  return useCallback(() => {
    const started = visit.current;

    return () => focused.current && visit.current === started && navigation.isFocused();
  }, [navigation]);
}
