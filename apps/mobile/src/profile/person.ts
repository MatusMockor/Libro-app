import { succeeded, type Outcome } from '../auth/outcome';
import type { Profiles } from './profile-services';
import type { Profile } from './profile-types';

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

export function isBlockedByMe(profile: Profile): boolean {
  const blockedByMe: unknown = profile.blockedByMe;

  return blockedByMe === true;
}

export function withBlocking(profile: Profile, blocked: boolean): Profile {
  const blockedProfile = { ...profile, blockedByMe: blocked };
  if (!blocked) {
    return blockedProfile;
  }

  return withFollowing(blockedProfile, false);
}
