export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface TrunkShape {
  readonly base: Point;
  readonly top: Point;
  readonly baseWidth: number;
  readonly topWidth: number;
}

export interface LimbShape {
  readonly id: string;
  readonly from: Point;
  readonly to: Point;
  readonly thickness: number;
  readonly bare: boolean;
}

export interface LeafShape {
  readonly id: string;
  readonly center: Point;
  readonly length: number;
  readonly width: number;
  readonly rotation: number;
  readonly slow: boolean;
}

export interface RoundShape {
  readonly id: string;
  readonly center: Point;
  readonly radius: number;
}

export type OrnamentKind = 'insight' | 'congratulation' | 'group_reading' | 'other';

export interface OrnamentShape extends RoundShape {
  readonly kind: OrnamentKind;
}

export interface Bounds {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface TreeLayout {
  readonly seed: boolean;
  readonly trunk: TrunkShape;
  readonly limbs: readonly LimbShape[];
  readonly leaves: readonly LeafShape[];
  readonly flowers: readonly RoundShape[];
  readonly fruits: readonly RoundShape[];
  readonly ornaments: readonly OrnamentShape[];
  readonly bounds: Bounds;
}

export const TRUNK_ID = 'trunk';
