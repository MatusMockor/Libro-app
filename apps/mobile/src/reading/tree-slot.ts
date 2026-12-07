import type { Outcome } from '../auth/outcome';
import type { ReadingTree } from './reading-types';

export type TreeSlot =
  | { readonly kind: 'absent' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly tree: Outcome<ReadingTree> };

export const ABSENT_TREE: TreeSlot = { kind: 'absent' };
export const LOADING_TREE: TreeSlot = { kind: 'loading' };

export function loadedTreeOf(slot: TreeSlot): ReadingTree | undefined {
  return slot.kind === 'loaded' && slot.tree.ok ? slot.tree.value : undefined;
}
