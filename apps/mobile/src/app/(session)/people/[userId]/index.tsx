import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FollowButton, SafetyActions } from '../../../../components/profile/person-actions';
import { ProfileHeader } from '../../../../components/profile/profile-header';
import { ProfileScreenFrame } from '../../../../components/profile/profile-screen-frame';
import { ProfileSections } from '../../../../components/profile/profile-sections';
import { RemoteView } from '../../../../components/profile/remote-view';
import { t } from '../../../../i18n';
import { BLOCKED_PARAM, loadPerson, withFollowing, type Person } from '../../../../profile/person';
import { useRemote } from '../../../../profile/use-remote';
import { useAppServices } from '../../../../services/app-services-context';
import { useSubmission } from '../../../../services/use-submission';
import { spacing } from '../../../../theme/tokens';

export default function PersonScreen() {
  const router = useRouter();
  const { userId, blocked: blockedParam } = useLocalSearchParams<{
    userId: string;
    blocked?: string;
  }>();
  const { profile } = useAppServices();
  const [blocked, setBlocked] = useState(blockedParam === BLOCKED_PARAM);
  const relationship = useSubmission();
  const person = useRemote(
    useCallback(() => loadPerson(profile.profiles, userId), [profile, userId]),
  );

  const openList = (list: 'followers' | 'following') => {
    router.push({ pathname: `/people/[userId]/${list}`, params: { userId } });
  };

  return (
    <ProfileScreenFrame>
      <RemoteView
        remote={person}
        failedMessage={t('profile.loadFailed')}
        notFoundMessage={t('profile.errors.profileNotFound')}
      >
        {({ profile: shown, isMe }: Person) => {
          if (isMe) {
            return <Redirect href="/profile" />;
          }

          const followingChanged = (following: boolean) => {
            person.update((latest) => ({
              ...latest,
              profile: withFollowing(latest.profile, following),
            }));
          };

          return (
            <View style={styles.content}>
              <ProfileHeader
                profile={shown}
                onFollowers={() => {
                  openList('followers');
                }}
                onFollowing={() => {
                  openList('following');
                }}
              />
              {blocked ? null : (
                <FollowButton
                  profile={shown}
                  submission={relationship}
                  onFollowingChange={followingChanged}
                />
              )}
              <ProfileSections
                accessKey={`${String(shown.followedByMe)}-${String(blocked)}`}
                userId={shown.userId}
                own={false}
              />
              <SafetyActions
                userId={shown.userId}
                blocked={blocked}
                submission={relationship}
                onBlockedChange={(next) => {
                  setBlocked(next);
                  if (next) {
                    followingChanged(false);
                  }

                  void person.reload();
                }}
              />
            </View>
          );
        }}
      </RemoteView>
    </ProfileScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.xl,
  },
});
