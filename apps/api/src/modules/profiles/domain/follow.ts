export const MAX_FOLLOWING = 2000;

export interface FollowState {
  readonly following: boolean;
  readonly followeeExists: boolean;
  readonly followingCount: number;
  readonly blockedEitherWay: boolean;
}

export type FollowDecision =
  'followed' | 'already_following' | 'followee_not_found' | 'limit_reached';

export function decideFollow(
  { following, followeeExists, followingCount, blockedEitherWay }: FollowState,
  limit: number,
): FollowDecision {
  if (!followeeExists || blockedEitherWay) {
    return 'followee_not_found';
  }

  if (following) {
    return 'already_following';
  }

  return followingCount >= limit ? 'limit_reached' : 'followed';
}
