import type { WorkSummary } from '../../books/index.js';
import type { MediaWithUrls } from '../../media/index.js';
import type { FollowListsVisibility } from './follow-lists-visibility.js';
import type { Genre } from './genres.js';

export type Avatar = Pick<MediaWithUrls, 'variants' | 'urlsExpireAt'>;

export interface StoredProfileSummary {
  readonly userId: string;
  readonly handle: string;
  readonly displayName: string | null;
  readonly avatarMediaId: string | null;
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
}

export interface ProfileSummary {
  readonly userId: string;
  readonly handle: string;
  readonly displayName: string | null;
  readonly avatar: Avatar | null;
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
  readonly followListsVisibility?: FollowListsVisibility | undefined;
}

export interface ProfileSearchQuery {
  readonly text: string;
  readonly limit: number;
  readonly offset: number;
}
