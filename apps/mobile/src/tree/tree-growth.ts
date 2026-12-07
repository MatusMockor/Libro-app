import { isTreeEngineVersion, type TreeV1 } from '@libro/tree-engine';
import { TRUNK_ID } from './tree-layout';

export interface TreeGrowth {
  readonly counted: boolean;
  readonly branches: number;
  readonly leaves: number;
  readonly flowers: number;
  readonly twigs: number;
  readonly fruits: number;
}

export function growthBetween(before: TreeV1, after: TreeV1): TreeGrowth | undefined {
  if (!bothRenderable(before, after)) {
    return undefined;
  }

  return {
    counted: after.stats.countedSessions > before.stats.countedSessions,
    branches: added(
      before.branches.filter((branch) => !branch.bare),
      after.branches.filter((branch) => !branch.bare),
    ),
    twigs: added(
      before.branches.filter((branch) => branch.bare),
      after.branches.filter((branch) => branch.bare),
    ),
    leaves: added(before.leaves, after.leaves),
    flowers: added(before.flowers, after.flowers),
    fruits: added(before.fruits, after.fruits),
  };
}

export function bothRenderable(
  first: { readonly treeEngineVersion: unknown },
  second: { readonly treeEngineVersion: unknown },
): boolean {
  return (
    isTreeEngineVersion(first.treeEngineVersion) && isTreeEngineVersion(second.treeEngineVersion)
  );
}

export function elementIdsOf(tree: TreeV1): ReadonlySet<string> {
  return new Set([
    TRUNK_ID,
    ...[...tree.branches, ...tree.leaves, ...tree.flowers, ...tree.fruits, ...tree.decorations].map(
      (element) => element.id,
    ),
  ]);
}

function added(before: readonly { id: string }[], after: readonly { id: string }[]): number {
  const known = new Set(before.map((element) => element.id));

  return after.filter((element) => !known.has(element.id)).length;
}
