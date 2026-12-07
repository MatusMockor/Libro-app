import { succeeded, type Outcome } from '../auth/outcome';
import type { PrivacySettings, Profiles } from './profile-services';
import type { FollowListsVisibility, ReadingPrivacy } from './profile-types';

export interface PrivacyState {
  readonly reading: ReadingPrivacy;
  readonly followLists: FollowListsVisibility;
}

export type ReadingPrivacyKey = keyof ReadingPrivacy;

export const READING_PRIVACY_KEYS: readonly ReadingPrivacyKey[] = [
  'liveSessions',
  'readingActivity',
  'forest',
];

export async function loadPrivacy(
  privacy: PrivacySettings,
  profiles: Profiles,
): Promise<Outcome<PrivacyState>> {
  const [reading, own] = await Promise.all([privacy.readingPrivacy(), profiles.own()]);
  if (!reading.ok) {
    return reading;
  }

  if (!own.ok) {
    return own;
  }

  return succeeded({ reading: reading.value, followLists: own.value.followListsVisibility });
}
