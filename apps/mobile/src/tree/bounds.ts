import type { Bounds, Point, TreeLayout } from './tree-layout';

const MIN_HALF_WIDTH = 160;
const MIN_HEIGHT = 300;
const PADDING = 16;
const GROUND_DEPTH = 24;

export function boundsOf(layout: Omit<TreeLayout, 'bounds'>): Bounds {
  const reaches = [
    ...trunkReach(layout.trunk.base, layout.trunk.top, layout.trunk.baseWidth),
    ...layout.limbs.flatMap((limb) => [
      { point: limb.from, reach: limb.thickness / 2 },
      { point: limb.to, reach: limb.thickness / 2 },
    ]),
    ...layout.leaves.map((leaf) => ({ point: leaf.center, reach: leaf.length / 2 })),
    ...[...layout.flowers, ...layout.fruits, ...layout.ornaments].map((round) => ({
      point: round.center,
      reach: round.radius,
    })),
  ];
  const halfWidth = Math.max(
    MIN_HALF_WIDTH,
    ...reaches.map(({ point, reach }) => Math.abs(point.x) + reach),
  );
  const top = Math.min(-MIN_HEIGHT, ...reaches.map(({ point, reach }) => point.y - reach));
  const bottom = Math.max(...reaches.map(({ point, reach }) => point.y + reach));

  return {
    minX: -halfWidth - PADDING,
    minY: top - PADDING,
    maxX: halfWidth + PADDING,
    maxY: Math.max(GROUND_DEPTH, bottom + PADDING),
  };
}

function trunkReach(base: Point, top: Point, width: number) {
  return [
    { point: base, reach: width / 2 },
    { point: top, reach: width / 2 },
  ];
}
