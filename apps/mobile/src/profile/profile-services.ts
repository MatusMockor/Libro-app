import type { Unsubscribe } from '../auth/observable-value';
import type { Outcome } from '../auth/outcome';
import type { Page, PageCursor } from '../data/paging';
import type {
  AvatarPreset,
  BookSummary,
  OwnProfile,
  Profile,
  ProfileChanges,
  ProfileSummary,
  ReadingPrivacy,
  ReadingPrivacyChanges,
  ReportReason,
  Review,
  TreeEntry,
} from './profile-types';

export type FollowList = 'followers' | 'following';

export interface Profiles {
  own(): Promise<Outcome<OwnProfile>>;
  ownUserId(): Promise<Outcome<string>>;
  find(userId: string): Promise<Outcome<Profile>>;
  update(changes: ProfileChanges): Promise<Outcome<OwnProfile>>;
  search(query: string, cursor: PageCursor | undefined): Promise<Outcome<Page<ProfileSummary>>>;
  followList(
    userId: string,
    list: FollowList,
    cursor: PageCursor | undefined,
  ): Promise<Outcome<Page<ProfileSummary>>>;
}

export interface SocialActions {
  follow(userId: string): Promise<Outcome<void>>;
  unfollow(userId: string): Promise<Outcome<void>>;
  block(userId: string): Promise<Outcome<void>>;
  unblock(userId: string): Promise<Outcome<void>>;
  blocked(cursor: PageCursor | undefined): Promise<Outcome<Page<ProfileSummary>>>;
  report(userId: string, reason: ReportReason, text: string): Promise<Outcome<void>>;
}

export interface PrivacySettings {
  readingPrivacy(): Promise<Outcome<ReadingPrivacy>>;
  updateReadingPrivacy(changes: ReadingPrivacyChanges): Promise<Outcome<ReadingPrivacy>>;
}

export type TreeOwner =
  { readonly kind: 'me' } | { readonly kind: 'user'; readonly userId: string };

export interface Forests {
  forest(owner: TreeOwner, cursor: PageCursor | undefined): Promise<Outcome<Page<TreeEntry>>>;
  tree(owner: TreeOwner, readingId: string): Promise<Outcome<TreeEntry>>;
}

export interface ProfileReviews {
  of(userId: string, cursor: PageCursor | undefined): Promise<Outcome<Page<Review>>>;
}

export interface BookFinder {
  search(query: string, cursor: PageCursor | undefined): Promise<Outcome<Page<BookSummary>>>;
}

export interface AvatarChanges {
  choosePhoto(): Promise<Outcome<OwnProfile | undefined>>;
  hasUnappliedPhoto(): boolean;
  onUnappliedPhotoChange(listener: () => void): Unsubscribe;
  retryPhoto(): Promise<Outcome<OwnProfile | undefined>>;
  choosePreset(preset: AvatarPreset): Promise<Outcome<OwnProfile>>;
  remove(): Promise<Outcome<OwnProfile>>;
}

export interface ProfileServices {
  readonly profiles: Profiles;
  readonly social: SocialActions;
  readonly privacy: PrivacySettings;
  readonly forests: Forests;
  readonly reviews: ProfileReviews;
  readonly books: BookFinder;
  readonly avatar: AvatarChanges;
}
