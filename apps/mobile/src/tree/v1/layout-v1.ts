import type { BranchV1, DecorationV1, LeafV1, TreeV1 } from '@libro/tree-engine';
import { boundsOf } from '../bounds';
import type {
  LeafShape,
  LimbShape,
  OrnamentKind,
  OrnamentShape,
  Point,
  RoundShape,
  TreeLayout,
} from '../tree-layout';

const FULL_POSITION = 1000;
const RADIANS_PER_DEGREE = Math.PI / 180;
const TRUNK_TOP_RATIO = 0.45;
const LEAF_SPREAD_DEGREES = 55;
const LEAF_LENGTH_SCALE = 3.2;
const LEAF_WIDTH_RATIO = 0.5;
const FLOWER_SCALE = 2.4;
const FRUIT_SCALE = 1.8;
const ORNAMENT_RADIUS = 8;
const PRECISION = 100;
const SLOW_LEAF = /\.s\d+$/;
const TRAILING_INDEX = /(\d+)$/;
const ORNAMENT_KINDS: ReadonlySet<string> = new Set(['insight', 'congratulation', 'group_reading']);

interface Frame {
  readonly origin: Point;
  readonly direction: number;
  readonly length: number;
}

export function layoutTreeV1(tree: TreeV1): TreeLayout {
  const trunkFrame: Frame = { origin: { x: 0, y: 0 }, direction: 0, length: tree.trunk.height };
  const frames = framesOf(tree.branches, trunkFrame);
  const frameOf = (branchId: string | null): Frame =>
    (branchId === null ? undefined : frames.get(branchId)) ?? trunkFrame;
  const shapes = {
    seed: tree.stage === 'seed',
    trunk: {
      base: trunkFrame.origin,
      top: pointAlong(trunkFrame, FULL_POSITION),
      baseWidth: tree.trunk.thickness,
      topWidth: tree.trunk.thickness * TRUNK_TOP_RATIO,
    },
    limbs: tree.branches.map((branch) => limbOf(branch, frameOf(branch.id))),
    leaves: tree.leaves.map((leaf) => leafOf(leaf, frameOf(leaf.branchId))),
    flowers: tree.flowers.map((flower): RoundShape => ({
      id: flower.id,
      center: pointAlong(frameOf(flower.branchId), flower.position),
      radius: flower.size * FLOWER_SCALE,
    })),
    fruits: tree.fruits.map((fruit): RoundShape => {
      const radius = fruit.size * FRUIT_SCALE;
      const anchor = pointAlong(frameOf(fruit.branchId), fruit.position);

      return { id: fruit.id, center: { x: anchor.x, y: anchor.y + radius }, radius };
    }),
    ornaments: tree.decorations.map((decoration) =>
      ornamentOf(decoration, frameOf(decoration.branchId)),
    ),
  };

  return { ...shapes, bounds: boundsOf(shapes) };
}

function framesOf(branches: readonly BranchV1[], trunk: Frame): Map<string, Frame> {
  const frames = new Map<string, Frame>();
  for (const branch of branches) {
    const parent = (branch.parentId === null ? undefined : frames.get(branch.parentId)) ?? trunk;
    frames.set(branch.id, {
      origin: pointAlong(parent, branch.position),
      direction: parent.direction + branch.angle,
      length: branch.length,
    });
  }

  return frames;
}

function limbOf(branch: BranchV1, frame: Frame): LimbShape {
  return {
    id: branch.id,
    from: frame.origin,
    to: pointAlong(frame, FULL_POSITION),
    thickness: branch.thickness,
    bare: branch.bare,
  };
}

function leafOf(leaf: LeafV1, host: Frame): LeafShape {
  const rotation = host.direction + sideOf(leaf.id) * LEAF_SPREAD_DEGREES;
  const length = leaf.size * LEAF_LENGTH_SCALE;
  const anchor = pointAlong(host, leaf.position);

  return {
    id: leaf.id,
    center: offset(anchor, rotation, length / 2),
    length,
    width: length * LEAF_WIDTH_RATIO,
    rotation,
    slow: SLOW_LEAF.test(leaf.id),
  };
}

function ornamentOf(decoration: DecorationV1, host: Frame): OrnamentShape {
  return {
    id: decoration.id,
    kind: ornamentKindOf(decoration.kind),
    center: pointAlong(host, decoration.position),
    radius: ORNAMENT_RADIUS,
  };
}

function ornamentKindOf(kind: string): OrnamentKind {
  if (!ORNAMENT_KINDS.has(kind)) {
    return 'other';
  }

  return kind as OrnamentKind;
}

function sideOf(id: string): number {
  const index = Number(TRAILING_INDEX.exec(id)?.[1] ?? 0);

  return index % 2 === 0 ? -1 : 1;
}

function pointAlong(frame: Frame, position: number): Point {
  return offset(frame.origin, frame.direction, (frame.length * position) / FULL_POSITION);
}

function offset(point: Point, directionDegrees: number, distance: number): Point {
  const radians = directionDegrees * RADIANS_PER_DEGREE;

  return {
    x: rounded(point.x + Math.sin(radians) * distance),
    y: rounded(point.y - Math.cos(radians) * distance),
  };
}

function rounded(value: number): number {
  return Math.round(value * PRECISION) / PRECISION;
}
