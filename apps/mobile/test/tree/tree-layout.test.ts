import { describe, expect, it } from '@jest/globals';
import { computeTree, type TreeV1 } from '@libro/tree-engine';
import { layoutTree } from '../../src/tree';

function handmadeTree(overrides: Partial<TreeV1> = {}): TreeV1 {
  return {
    treeEngineVersion: 1,
    stage: 'sapling',
    growth: 100,
    trunk: { height: 100, thickness: 10 },
    branches: [
      {
        id: 'b0',
        parentId: null,
        position: 1000,
        angle: 90,
        length: 50,
        thickness: 4,
        bare: false,
      },
      {
        id: 'b0.t0',
        parentId: 'b0',
        position: 500,
        angle: 90,
        length: 40,
        thickness: 1,
        bare: true,
      },
    ],
    leaves: [
      { id: 'b0.l0', branchId: 'b0', position: 0, size: 5 },
      { id: 'b0.s1', branchId: 'b0', position: 0, size: 5 },
    ],
    flowers: [{ id: 'b0.f0', branchId: 'b0', position: 1000, size: 5 }],
    fruits: [{ id: 'fruit0', branchId: null, position: 500, size: 5 }],
    decorations: [{ id: 'insight:1', kind: 'insight', branchId: 'b0', position: 500 }],
    stats: { countedSessions: 1, ignoredSessions: 0, countedSeconds: 1800 },
    ...overrides,
  };
}

function engineTree(): TreeV1 {
  return computeTree({
    seed: 'reading-golden',
    finished: true,
    sessions: Array.from({ length: 12 }, (_, index) => ({
      activeSeconds: 2400,
      checkpoints: [{ page: 20 * (index + 1) }],
      markedParts: [
        { kind: 'good' as const, fromPage: 1, toPage: 40 },
        { kind: 'slow' as const, fromPage: 41, toPage: 45 },
        { kind: 'skipped' as const, fromPage: 46, toPage: 60 },
      ],
    })),
    decorations: [
      { id: 'group:host', kind: 'group_reading' },
      { id: 'congratulation:friend', kind: 'congratulation' },
    ],
  });
}

describe('tree layout v1', () => {
  it('lays out the same tree identically every time', () => {
    const tree = engineTree();

    expect(layoutTree(tree)).toEqual(layoutTree(JSON.parse(JSON.stringify(tree)) as TreeV1));
  });

  it('turns positions and angles into points along each parent', () => {
    const layout = layoutTree(handmadeTree());

    expect(layout?.trunk.top).toEqual({ x: 0, y: -100 });
    expect(layout?.limbs[0]).toEqual({
      id: 'b0',
      from: { x: 0, y: -100 },
      to: { x: 50, y: -100 },
      thickness: 4,
      bare: false,
    });
    expect(layout?.limbs[1]).toMatchObject({
      id: 'b0.t0',
      from: { x: 25, y: -100 },
      to: { x: 25, y: -60 },
      bare: true,
    });
  });

  it('spreads leaves to both sides and tells slow leaves apart', () => {
    const layout = layoutTree(handmadeTree());
    const [base, slow] = layout?.leaves ?? [];

    expect(base).toMatchObject({ rotation: 35, slow: false });
    expect(slow).toMatchObject({ rotation: 145, slow: true });
  });

  it('hangs fruits below their branch and puts the rest on top', () => {
    const layout = layoutTree(handmadeTree());

    expect(layout?.fruits[0]).toEqual({ id: 'fruit0', center: { x: 0, y: -41 }, radius: 9 });
    expect(layout?.flowers[0]).toEqual({ id: 'b0.f0', center: { x: 50, y: -100 }, radius: 12 });
    expect(layout?.ornaments[0]).toMatchObject({ kind: 'insight', center: { x: 25, y: -100 } });
  });

  it('frames the whole tree and keeps small trees in a minimum frame', () => {
    const small = layoutTree(handmadeTree());
    const large = layoutTree(engineTree());

    expect(small?.bounds).toEqual({ minX: -176, minY: -316, maxX: 176, maxY: 24 });
    for (const limb of large?.limbs ?? []) {
      expect(limb.to.x).toBeGreaterThanOrEqual(large?.bounds.minX ?? 0);
      expect(limb.to.x).toBeLessThanOrEqual(large?.bounds.maxX ?? 0);
      expect(limb.to.y).toBeGreaterThanOrEqual(large?.bounds.minY ?? 0);
    }
  });

  it('frames parts that grow below the ground', () => {
    const layout = layoutTree(
      computeTree({
        seed: '00000000-0000-4000-8000-0000000063c0',
        finished: false,
        sessions: Array.from({ length: 8 }, (_, index) => ({
          activeSeconds: 7200,
          checkpoints: [{ page: 100 * (index + 1) }],
          markedParts: [{ kind: 'skipped' as const, fromPage: 1, toPage: 75 }],
        })),
        decorations: [],
      }),
    );
    const lowest = Math.max(
      ...(layout?.limbs ?? []).flatMap((limb) => [
        limb.from.y + limb.thickness / 2,
        limb.to.y + limb.thickness / 2,
      ]),
    );

    expect(lowest).toBeGreaterThan(24);
    expect(layout?.bounds.maxY).toBeGreaterThanOrEqual(lowest);
  });

  it('attaches parts of an unknown branch to the trunk and tolerates unknown decorations', () => {
    const layout = layoutTree(
      handmadeTree({
        leaves: [{ id: 'b9.l0', branchId: 'b9', position: 1000, size: 5 }],
        decorations: [
          {
            id: 'x',
            kind: 'sparkle' as TreeV1['decorations'][number]['kind'],
            branchId: null,
            position: 0,
          },
        ],
      }),
    );

    expect(layout?.leaves[0]?.center.y).toBeLessThan(-100);
    expect(layout?.ornaments[0]?.kind).toBe('other');
  });

  it('does not lay out a tree of an unknown engine version', () => {
    expect(layoutTree({ ...handmadeTree(), treeEngineVersion: 2 })).toBeUndefined();
  });
});
