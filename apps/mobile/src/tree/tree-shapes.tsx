import { Circle, Ellipse, G, Line, Path } from 'react-native-svg';
import { colors } from '../theme/tokens';
import {
  TRUNK_ID,
  type OrnamentShape,
  type Point,
  type RoundShape,
  type TreeLayout,
} from './tree-layout';

const PETALS = [0, 72, 144, 216, 288].map((degrees) => (degrees * Math.PI) / 180);
const PETAL_DISTANCE = 0.55;
const PETAL_RADIUS = 0.5;
const FLOWER_CENTER = 0.4;
const ORNAMENT_RING = 0.35;
const LIMB_TIP_RATIO = 0.6;
const SEED_RADIUS_X = 10;
const SEED_RADIUS_Y = 6;

interface TreeShapesProps {
  readonly layout: TreeLayout;
  readonly include: (id: string) => boolean;
}

export function TreeShapes({ layout, include }: TreeShapesProps) {
  const limbs = layout.limbs.filter((limb) => include(limb.id));

  return (
    <G>
      {limbs.map((limb) => (
        <Line
          key={limb.id}
          x1={limb.from.x}
          y1={limb.from.y}
          x2={limb.to.x}
          y2={limb.to.y}
          stroke={limb.bare ? colors.barkLight : colors.bark}
          strokeWidth={Math.max(1, limb.thickness * (limb.bare ? 1 : LIMB_TIP_RATIO))}
          strokeLinecap="round"
        />
      ))}
      {include(TRUNK_ID) ? <Trunk layout={layout} /> : null}
      {layout.leaves
        .filter((leaf) => include(leaf.id))
        .map((leaf) => (
          <Ellipse
            key={leaf.id}
            cx={leaf.center.x}
            cy={leaf.center.y}
            rx={leaf.width / 2}
            ry={leaf.length / 2}
            transform={rotation(leaf.rotation, leaf.center)}
            fill={leaf.slow ? colors.leafLight : colors.leaf}
          />
        ))}
      {layout.flowers
        .filter((flower) => include(flower.id))
        .map((flower) => (
          <Flower key={flower.id} flower={flower} />
        ))}
      {layout.fruits
        .filter((fruit) => include(fruit.id))
        .map((fruit) => (
          <Circle
            key={fruit.id}
            cx={fruit.center.x}
            cy={fruit.center.y}
            r={fruit.radius}
            fill={colors.primary}
          />
        ))}
      {layout.ornaments
        .filter((ornament) => include(ornament.id))
        .map((ornament) => (
          <Ornament key={ornament.id} ornament={ornament} />
        ))}
    </G>
  );
}

function Trunk({ layout }: { readonly layout: TreeLayout }) {
  const { base, top, baseWidth, topWidth } = layout.trunk;
  const path = [
    ['M', base.x - baseWidth / 2, base.y],
    ['L', top.x - topWidth / 2, top.y],
    ['L', top.x + topWidth / 2, top.y],
    ['L', base.x + baseWidth / 2, base.y],
    ['Z'],
  ]
    .flat()
    .join(' ');

  return (
    <G>
      <Path d={path} fill={colors.bark} />
      {layout.seed ? (
        <Ellipse cx={base.x} cy={base.y} rx={SEED_RADIUS_X} ry={SEED_RADIUS_Y} fill={colors.bark} />
      ) : null}
    </G>
  );
}

function Flower({ flower }: { readonly flower: RoundShape }) {
  const { center, radius } = flower;

  return (
    <G>
      {PETALS.map((angle) => (
        <Circle
          key={angle}
          cx={center.x + Math.sin(angle) * radius * PETAL_DISTANCE}
          cy={center.y - Math.cos(angle) * radius * PETAL_DISTANCE}
          r={radius * PETAL_RADIUS}
          fill={colors.blossom}
        />
      ))}
      <Circle cx={center.x} cy={center.y} r={radius * FLOWER_CENTER} fill={colors.saffron} />
    </G>
  );
}

function Ornament({ ornament }: { readonly ornament: OrnamentShape }) {
  const { center, radius } = ornament;
  if (ornament.kind === 'group_reading') {
    return (
      <Circle
        cx={center.x}
        cy={center.y}
        r={radius}
        fill="none"
        stroke={colors.leafDark}
        strokeWidth={radius * ORNAMENT_RING}
      />
    );
  }

  return (
    <Circle
      cx={center.x}
      cy={center.y}
      r={radius}
      fill={ORNAMENT_FILLS[ornament.kind]}
      stroke={colors.surface}
      strokeWidth={radius * ORNAMENT_RING}
    />
  );
}

const ORNAMENT_FILLS: Readonly<Record<Exclude<OrnamentShape['kind'], 'group_reading'>, string>> = {
  insight: colors.saffronDark,
  congratulation: colors.primary,
  other: colors.textMuted,
};

function rotation(degrees: number, center: Point): string {
  return `rotate(${[degrees, center.x, center.y].join(' ')})`;
}
