import type { WorkSummary } from '../../books/index.js';
import type { MediaWithUrls } from '../../media/index.js';
import type { AvatarPreset } from './avatar-presets.js';
import type { FollowListsVisibility } from './follow-lists-visibility.js';
import type { Genre } from './genres.js';

export type Avatar = Pick<MediaWithUrls, 'variants' | 'urlsExpireAt'>;

export interface StoredProfileSummary {
  readonly userId: string;
  readonly handle: string;
  readonly displayName: string | null;
  readonly avatarMediaId: string | null;
  readonly avatarPreset: string | null;
  readonly official: boolean;
  readonly followedByMe: boolean;
}

export interface StoredProfile extends StoredProfileSummary {
  readonly bio: string | null;
  readonly favouriteQuote: string | null;
  readonly favouriteCafe: string | null;
  readonly favouriteGenres: readonly string[];
  readonly topBookIds: readonly string[];
  readonly followerCount: number;
  readonly followingCount: number;
  readonly followListsVisibility: FollowListsVisibility;
  readonly blockedByMe: boolean;
}

export interface ProfileSummary {
  readonly userId: string;
  readonly handle: string;
  readonly displayName: string | null;
  readonly avatar: Avatar | null;
  readonly avatarPreset: AvatarPreset | null;
  readonly official: boolean;
  readonly followedByMe: boolean;
}

export interface Profile extends ProfileSummary {
  readonly bio: string | null;
  readonly favouriteQuote: string | null;
  readonly favouriteCafe: string | null;
  readonly favouriteGenres: readonly Genre[];
  readonly topBooks: readonly WorkSummary[];
  readonly followerCount: number;
  readonly followingCount: number;
  readonly followListsVisibility: FollowListsVisibility;
  readonly blockedByMe: boolean;
}

export const MAX_TOP_BOOKS = 3;

export interface ProfileChanges {
  readonly handle?: string | undefined;
  readonly displayName?: string | null | undefined;
  readonly bio?: string | null | undefined;
  readonly favouriteQuote?: string | null | undefined;
  readonly favouriteCafe?: string | null | undefined;
  readonly favouriteGenres?: readonly Genre[] | undefined;
  readonly topBookIds?: readonly string[] | undefined;
  readonly avatarMediaId?: string | null | undefined;
  readonly avatarPreset?: AvatarPreset | null | undefined;
  readonly followListsVisibility?: FollowListsVisibility | undefined;
}

export function withExclusiveAvatar(changes: ProfileChanges): ProfileChanges {
  if (typeof changes.avatarPreset === 'string') {
    return { ...changes, avatarMediaId: null };
  }

  if (typeof changes.avatarMediaId === 'string') {
    return { ...changes, avatarPreset: null };
  }

  return changes;
}

export interface ProfileSearchQuery {
  readonly text: string;
  readonly limit: number;
  readonly offset: number;
}
