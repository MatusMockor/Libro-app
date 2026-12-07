import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { FollowButton, SafetyActions } from '../../../../components/profile/person-actions';
import { ProfileHeader } from '../../../../components/profile/profile-header';
import { ProfileScreenFrame } from '../../../../components/profile/profile-screen-frame';
import { ProfileSections } from '../../../../components/profile/profile-sections';
import { RemoteView } from '../../../../components/profile/remote-view';
import { t } from '../../../../i18n';
import { loadPerson, type Person } from '../../../../profile/person';
import { useRemote } from '../../../../profile/use-remote';
import { useAppServices } from '../../../../services/app-services-context';
import { spacing } from '../../../../theme/tokens';

export default function PersonScreen() {
  const router = useRouter();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { profile } = useAppServices();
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

          const update = (next: Person['profile']) => {
            person.replace({ profile: next, isMe });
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
              <FollowButton profile={shown} onChange={update} />
              <ProfileSections userId={shown.userId} own={false} />
              <SafetyActions profile={shown} onChange={update} />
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
