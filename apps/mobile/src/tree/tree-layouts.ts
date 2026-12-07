import { isTreeEngineVersion, type Tree, type TreeEngineVersion } from '@libro/tree-engine';
import type { TreeLayout } from './tree-layout';
import { layoutTreeV1 } from './v1/layout-v1';

export type RenderableTree = Tree;

type TreeLayouts = { readonly [Version in TreeEngineVersion]: (tree: Tree<Version>) => TreeLayout };

const TREE_LAYOUTS: TreeLayouts = {
  1: layoutTreeV1,
};

export function layoutTree(tree: { readonly treeEngineVersion: unknown }): TreeLayout | undefined {
  if (!isTreeEngineVersion(tree.treeEngineVersion)) {
    return undefined;
  }

  return TREE_LAYOUTS[tree.treeEngineVersion](tree as Tree);
}
