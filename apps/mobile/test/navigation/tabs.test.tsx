import { describe, expect, it } from '@jest/globals';
import { fireEvent, screen } from 'expo-router/testing-library';
import { problem } from '../support/fake-api';
import { prepareDevice, renderApp } from '../support/test-app';

const TAB_LABELS = ['Domov', 'Mapa', 'Čítať', 'Profil'];

describe('navigation', () => {
  it('shows the four tabs', async () => {
    await prepareDevice({ signedIn: true });
    await renderApp();

    expect(await screen.findByRole('tab', { name: 'Čítať' })).toBeTruthy();
    for (const label of TAB_LABELS) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
  });

  it('marks the read tab button as selected only on the read tab', async () => {
    await prepareDevice({ signedIn: true });
    await renderApp();

    expect(await screen.findByRole('tab', { name: 'Čítať' })).not.toBeSelected();

    await fireEvent.press(screen.getByRole('tab', { name: 'Čítať' }));

    expect(await screen.findByText('Začať čítanie')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Čítať' })).toBeSelected();
  });

  it('opens the reading session from the read tab', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('GET', '/v1/reading-sessions/current', () =>
      problem(404, 'reading_session_not_found'),
    );
    await renderApp('/read');

    await fireEvent.press(await screen.findByText('Začať čítanie'));

    expect(await screen.findByText('Čo dnes čítaš?')).toBeTruthy();
    expect(screen).toHavePathname('/reading-session');
  });

  it('shows the reading session without the tab bar', async () => {
    const device = await prepareDevice({ signedIn: true });
    device.api.on('GET', '/v1/reading-sessions/current', () =>
      problem(404, 'reading_session_not_found'),
    );
    await renderApp('/reading-session');

    expect(await screen.findByText('Čo dnes čítaš?')).toBeTruthy();
    for (const label of TAB_LABELS) {
      expect(screen.queryByText(label)).toBeNull();
    }
  });
});
