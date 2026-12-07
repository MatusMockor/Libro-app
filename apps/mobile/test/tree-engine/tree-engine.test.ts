import { describe, expect, it } from '@jest/globals';
import { computeTree, LATEST_TREE_ENGINE_VERSION } from '@libro/tree-engine';

describe('tree engine', () => {
  it('computes a tree from the shared package', () => {
    const tree = computeTree({
      seed: 'reading-1',
      finished: false,
      sessions: [{ activeSeconds: 1800, checkpoints: [{ page: 12 }], markedParts: [] }],
      decorations: [],
    });

    expect(tree.treeEngineVersion).toBe(LATEST_TREE_ENGINE_VERSION);
    expect(tree.stats.countedSessions).toBe(1);
    expect(tree.branches).toHaveLength(1);
  });
});
