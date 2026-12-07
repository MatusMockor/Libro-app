import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { OutlineButton } from '../../components/outline-button';
import { PrimaryButton } from '../../components/primary-button';
import { ProfileHeader } from '../../components/profile/profile-header';
import { ProfileScreenFrame } from '../../components/profile/profile-screen-frame';
import { ProfileSections } from '../../components/profile/profile-sections';
import { RemoteView } from '../../components/profile/remote-view';
import { TextButton } from '../../components/text-button';
import { t } from '../../i18n';
import { useRemote } from '../../profile/use-remote';
import { useAppServices } from '../../services/app-services-context';
import { spacing } from '../../theme/tokens';

export default function ProfileScreen() {
  const router = useRouter();
  const { profile } = useAppServices();
  const own = useRemote(useCallback(() => profile.profiles.own(), [profile]));

  const openList = (userId: string, list: 'followers' | 'following') => {
    router.push({ pathname: `/people/[userId]/${list}`, params: { userId } });
  };

  return (
    <ProfileScreenFrame
      showBack={false}
      aboveTabBar
      headerAction={
        <TextButton
          label={t('screens.profile.settings')}
          onPress={() => {
            router.push('/settings');
          }}
        />
      }
    >
      <RemoteView remote={own} failedMessage={t('profile.loadFailed')}>
        {(me) => (
          <View style={styles.content}>
            <ProfileHeader
              profile={me}
              onFollowers={() => {
                openList(me.userId, 'followers');
              }}
              onFollowing={() => {
                openList(me.userId, 'following');
              }}
            />
            <View style={styles.actions}>
              <PrimaryButton
                label={t('profile.edit')}
                onPress={() => {
                  router.push('/profile-edit');
                }}
              />
              <OutlineButton
                label={t('profile.findPeople')}
                onPress={() => {
                  router.push('/people/search');
                }}
              />
            </View>
            <ProfileSections userId={me.userId} own />
          </View>
        )}
      </RemoteView>
    </ProfileScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.xl,
  },
  actions: {
    gap: spacing.sm,
  },
});
