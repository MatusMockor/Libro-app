import { succeeded, type Outcome } from '../auth/outcome';
import type { Profiles } from './profile-services';
import type { Profile } from './profile-types';

export const BLOCKED_PARAM = '1';

export interface Person {
  readonly profile: Profile;
  readonly isMe: boolean;
}

export async function loadPerson(profiles: Profiles, userId: string): Promise<Outcome<Person>> {
  const [profile, ownUserId] = await Promise.all([profiles.find(userId), profiles.ownUserId()]);
  if (!profile.ok) {
    return profile;
  }

  if (!ownUserId.ok) {
    return ownUserId;
  }

  return succeeded({ profile: profile.value, isMe: ownUserId.value === profile.value.userId });
}

export function withFollowing(profile: Profile, following: boolean): Profile {
  if (profile.followedByMe === following) {
    return profile;
  }

  return {
    ...profile,
    followedByMe: following,
    followerCount: Math.max(0, profile.followerCount + (following ? 1 : -1)),
  };
}
