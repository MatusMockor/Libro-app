import { jest } from '@jest/globals';
import { act } from 'expo-router/testing-library';
import { AppState, type AppStateStatus } from 'react-native';

type ChangeListener = (state: AppStateStatus) => void;

interface Subscription {
  readonly remove: jest.Mock;
}

function activeListeners(): ChangeListener[] {
  const { calls, results } = jest.mocked(AppState).addEventListener.mock;

  return calls.flatMap(([type, listener], index) => {
    const result = results[index];
    const subscription = result?.type === 'return' ? (result.value as Subscription) : undefined;
    if (
      type !== 'change' ||
      subscription === undefined ||
      subscription.remove.mock.calls.length > 0
    ) {
      return [];
    }

    return [listener];
  });
}

export async function returnToForeground(): Promise<void> {
  const listeners = activeListeners();
  await act(() => {
    listeners.forEach((listener) => {
      listener('background');
    });
    listeners.forEach((listener) => {
      listener('active');
    });
  });
}
