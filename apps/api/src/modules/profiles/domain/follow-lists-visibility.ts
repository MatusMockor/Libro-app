export const FOLLOW_LISTS_VISIBILITIES = ['everyone', 'nobody'] as const;

export type FollowListsVisibility = (typeof FOLLOW_LISTS_VISIBILITIES)[number];

export const DEFAULT_FOLLOW_LISTS_VISIBILITY: FollowListsVisibility = 'everyone';
