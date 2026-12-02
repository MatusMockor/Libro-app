import type { BlockDecision } from '../domain/block.js';

export const BLOCK_REPOSITORY = Symbol('BLOCK_REPOSITORY');

export interface NewBlock {
  readonly blockerId: string;
  readonly blockedId: string;
  readonly limit: number;
}

export type UnblockResult = 'unblocked' | 'blocked_not_found';

export interface BlockRepository {
  block(block: NewBlock): Promise<BlockDecision>;
  unblock(blockerId: string, blockedId: string): Promise<UnblockResult>;
  blockedEitherWay(userId: string, limitPerDirection: number): Promise<string[]>;
}
