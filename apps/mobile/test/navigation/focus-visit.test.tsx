import { describe, expect, it } from '@jest/globals';
import { router, useLocalSearchParams } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { useLayoutEffect } from 'react';
import { Text } from 'react-native';
import { useFocusVisit, type StillHere } from '../../src/navigation/use-focus-visit';

const visits = new Map<string, () => StillHere>();
const seenOnMount = new Map<string, boolean>();
let previousVisit: StillHere | undefined;

function KeyedScreen({ id }: { readonly id: string }) {
  visits.set(id, useFocusVisit());
  useLayoutEffect(() => {
    if (previousVisit !== undefined) {
      seenOnMount.set(id, previousVisit());
    }
  }, [id]);

  return <Text>{`Obrazovka ${id}`}</Text>;
}

function ItemRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return <KeyedScreen key={id} id={id} />;
}

async function openItem(id: string): Promise<void> {
  await renderRouter({ '[id]': ItemRoute }, { initialUrl: `/${id}` });
  expect(await screen.findByText(`Obrazovka ${id}`)).toBeTruthy();
}

describe('focus visit', () => {
  it('lasts while the screen stays focused', async () => {
    await openItem('first');

    const stillHere = visits.get('first')?.();

    expect(stillHere?.()).toBe(true);
  });

  it('ends when the keyed screen unmounts, before its passive effects are cleaned up', async () => {
    await openItem('first');
    previousVisit = visits.get('first')?.();

    await act(async () => {
      router.setParams({ id: 'second' });
      await Promise.resolve();
    });

    expect(await screen.findByText('Obrazovka second')).toBeTruthy();
    expect(seenOnMount.get('second')).toBe(false);
    expect(previousVisit?.()).toBe(false);
  });

  it('ends when navigation leaves the screen', async () => {
    await openItem('first');
    const stillHere = visits.get('first')?.();

    await act(async () => {
      router.push('/other');
      await Promise.resolve();
    });

    expect(stillHere?.()).toBe(false);
  });
});
