export const MAX_BLOCKS = 1000;

export interface BlockState {
  readonly blocking: boolean;
  readonly blockedExists: boolean;
  readonly blockingCount: number;
}

export type BlockDecision = 'blocked' | 'already_blocked' | 'blocked_not_found' | 'limit_reached';

export function decideBlock(
  { blocking, blockedExists, blockingCount }: BlockState,
  limit: number,
): BlockDecision {
  if (!blockedExists) {
    return 'blocked_not_found';
  }

  if (blocking) {
    return 'already_blocked';
  }

  return blockingCount >= limit ? 'limit_reached' : 'blocked';
}
