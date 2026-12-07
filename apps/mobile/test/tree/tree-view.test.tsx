import { describe, expect, it } from '@jest/globals';
import { computeTree, type TreeV1 } from '@libro/tree-engine';
import { render, screen } from '@testing-library/react-native';
import { TreeView } from '../../src/tree';

const SAPLING = computeTree({
  seed: 'reading-view',
  finished: false,
  sessions: [{ activeSeconds: 1800, checkpoints: [{ page: 10 }], markedParts: [] }],
  decorations: [],
});

describe('tree view', () => {
  it('draws the tree with a description of its stage', async () => {
    await render(<TreeView tree={SAPLING} height={220} />);

    expect(screen.getByRole('image', { name: 'Strom: malý stromček' })).toBeTruthy();
  });

  it('draws a seed before the first counted session', async () => {
    const seed = computeTree({
      seed: 'reading-view',
      finished: false,
      sessions: [],
      decorations: [],
    });

    await render(<TreeView tree={seed} height={220} grownFrom={seed} />);

    expect(screen.getByRole('image', { name: 'Strom: zatiaľ semienko' })).toBeTruthy();
  });

  it('asks for a newer app for a tree of an unknown engine version', async () => {
    const future = { ...SAPLING, treeEngineVersion: 2 } as unknown as TreeV1;

    await render(<TreeView tree={future} height={220} />);

    expect(screen.getByText('Tento strom zobrazí novšia verzia aplikácie.')).toBeTruthy();
  });
});
