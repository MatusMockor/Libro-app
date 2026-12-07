import { describe, expect, it } from '@jest/globals';
import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

const TAB_LABELS = ['Domov', 'Mapa', 'Čítať', 'Profil'];

describe('navigation', () => {
  it('shows the four tabs', async () => {
    await renderRouter('./src/app');

    for (const label of TAB_LABELS) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
  });

  it('marks the read tab button as selected only on the read tab', async () => {
    await renderRouter('./src/app');

    expect(screen.getByRole('tab', { name: 'Čítať' })).not.toBeSelected();

    await fireEvent.press(screen.getByRole('tab', { name: 'Čítať' }));

    expect(await screen.findByText('Začať čítanie')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Čítať' })).toBeSelected();
  });

  it('opens the reading session from the read tab', async () => {
    await renderRouter('./src/app', { initialUrl: '/read' });

    await fireEvent.press(screen.getByText('Začať čítanie'));

    expect(await screen.findByText('Čítanie')).toBeTruthy();
    expect(screen).toHavePathname('/reading-session');
  });

  it('shows the reading session without the tab bar', async () => {
    await renderRouter('./src/app', { initialUrl: '/reading-session' });

    expect(screen.getByText('Čítanie')).toBeTruthy();
    for (const label of TAB_LABELS) {
      expect(screen.queryByText(label)).toBeNull();
    }
  });
});
