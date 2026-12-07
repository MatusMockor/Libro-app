import { jest } from '@jest/globals';
import { act, fireEvent, screen } from 'expo-router/testing-library';

export async function typeInto(label: string, text: string): Promise<void> {
  await fireEvent.changeText(await screen.findByLabelText(fieldLabel(label)), text);
}

function fieldLabel(label: string): RegExp {
  return new RegExp(`^${RegExp.escape(label)}(, .+)?$`);
}

export async function press(name: string): Promise<void> {
  await fireEvent.press(await screen.findByRole('button', { name }));
}

interface RealTimers {
  setImmediate(callback: () => void): unknown;
}

export async function settleApp(rounds = 5): Promise<void> {
  const timers = jest.requireActual<RealTimers>('timers');
  for (let round = 0; round < rounds; round += 1) {
    await act(async () => {
      await new Promise<void>((resolve) => {
        timers.setImmediate(resolve);
      });
    });
  }
}
