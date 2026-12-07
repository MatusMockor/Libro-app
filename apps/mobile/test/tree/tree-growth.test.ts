import { describe, expect, it } from '@jest/globals';
import { computeTree, type TreeInput } from '@libro/tree-engine';
import { growthBetween } from '../../src/tree';

type Session = TreeInput['sessions'][number];

const FIRST: Session = {
  activeSeconds: 1800,
  checkpoints: [{ page: 20 }],
  markedParts: [],
};

function treeOf(sessions: readonly Session[], finished = false) {
  return computeTree({ seed: 'reading-growth', finished, sessions, decorations: [] });
}

describe('tree growth', () => {
  it('counts what a counted session added', () => {
    const second: Session = {
      activeSeconds: 1800,
      checkpoints: [{ page: 40 }],
      markedParts: [
        { kind: 'good', fromPage: 21, toPage: 30 },
        { kind: 'skipped', fromPage: 31, toPage: 35 },
      ],
    };

    const growth = growthBetween(treeOf([FIRST]), treeOf([FIRST, second]));

    expect(growth).toMatchObject({ counted: true, branches: 1, flowers: 1, twigs: 1, fruits: 0 });
    expect(growth?.leaves).toBeGreaterThan(0);
  });

  it('reports a short session as not counted', () => {
    const short: Session = { activeSeconds: 120, checkpoints: [{ page: 25 }], markedParts: [] };

    expect(growthBetween(treeOf([FIRST]), treeOf([FIRST, short]))).toEqual({
      counted: false,
      branches: 0,
      leaves: 0,
      flowers: 0,
      twigs: 0,
      fruits: 0,
    });
  });

  it('counts the fruits of a finished book', () => {
    expect(growthBetween(treeOf([FIRST]), treeOf([FIRST], true))?.fruits).toBeGreaterThan(0);
  });
});
