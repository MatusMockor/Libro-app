import type { components } from '@libro/contracts';

type Schemas = components['schemas'];

export type Profile = Schemas['Profile'];
export type OwnProfile = Schemas['OwnProfile'];
export type ProfileSummary = Schemas['ProfileSummary'];
export type ProfileAvatar = Schemas['ProfileAvatar'];
export type ProfileChanges = Schemas['UpdateProfile'];
export type Genre = Schemas['ProfileGenres']['genres'][number];
export type AvatarPreset = Schemas['ProfileAvatarPresets']['presets'][number];
export type FollowListsVisibility = OwnProfile['followListsVisibility'];
export type ReadingPrivacy = Schemas['ReadingPrivacy'];
export type ReadingPrivacyChanges = Schemas['UpdateReadingPrivacy'];
export type ReadingTree = Schemas['ReadingTree'];
export type Review = Schemas['Review'];
export type ReportReason = Schemas['CreateReport']['reason'];
export type BookSummary = Schemas['BookSearch']['items'][number];

export interface TopBook {
  readonly id: string;
  readonly title: string;
  readonly authors: readonly { readonly id: string; readonly name: string }[];
}

export interface ProfileView {
  readonly userId: string;
  readonly handle: string;
  readonly displayName: string | null;
  readonly bio: string | null;
  readonly favouriteQuote: string | null;
  readonly favouriteCafe: string | null;
  readonly favouriteGenres: readonly string[];
  readonly topBooks: readonly TopBook[];
  readonly avatar: ProfileAvatar | null;
  readonly avatarPreset: string | null;
  readonly official: boolean;
  readonly followerCount: number;
  readonly followingCount: number;
  readonly followedByMe: boolean;
}

export type TreeBook =
  | { readonly kind: 'found'; readonly book: TopBook }
  | { readonly kind: 'missing' }
  | { readonly kind: 'unavailable' };

export interface TreeEntry {
  readonly tree: ReadingTree;
  readonly book: TreeBook;
}
