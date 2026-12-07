import { useCallback, useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Outcome } from '../../auth/outcome';
import { FormMessage } from '../../components/form-message';
import { OutlineButton } from '../../components/outline-button';
import { PrimaryButton } from '../../components/primary-button';
import { Avatar } from '../../components/profile/avatar';
import { ProfileScreenFrame } from '../../components/profile/profile-screen-frame';
import { RemoteView } from '../../components/profile/remote-view';
import { SectionTitle } from '../../components/profile/section-title';
import { TextButton } from '../../components/text-button';
import { t } from '../../i18n';
import { AVATAR_PRESETS } from '../../profile/labels';
import { profileMessageOf } from '../../profile/profile-problem-messages';
import type { OwnProfile } from '../../profile/profile-types';
import { fill } from '../../profile/text-format';
import { useRemote } from '../../profile/use-remote';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';
import { colors, radii, sizes, spacing } from '../../theme/tokens';

interface Feedback {
  readonly tone: 'error' | 'info';
  readonly message: string;
}

export default function AvatarScreen() {
  const { profile } = useAppServices();
  const submission = useSubmission();
  const [feedback, setFeedback] = useState<Feedback | undefined>(undefined);
  const canRetryPhoto = useSyncExternalStore(
    useCallback(
      (listener: () => void) => profile.avatar.onUnappliedPhotoChange(listener),
      [profile],
    ),
    () => profile.avatar.hasUnappliedPhoto(),
  );
  const own = useRemote(useCallback(() => profile.profiles.own(), [profile]));

  const apply = (change: () => Promise<Outcome<OwnProfile | undefined>>) =>
    submission.run(async () => {
      setFeedback(undefined);
      const outcome = await change();
      if (!outcome.ok) {
        const key = profileMessageOf(outcome.problem);
        setFeedback(key === undefined ? undefined : { tone: 'error', message: t(key) });

        return;
      }

      if (outcome.value === undefined) {
        return;
      }

      own.replace(outcome.value);
      setFeedback({ tone: 'info', message: t('profile.avatar.saved') });
    });

  return (
    <ProfileScreenFrame title={t('profile.avatar.title')}>
      <RemoteView remote={own} failedMessage={t('profile.loadFailed')}>
        {(me) => (
          <View style={styles.content}>
            <View style={styles.preview}>
              <Avatar
                avatar={me.avatar}
                preset={me.avatarPreset}
                name={me.displayName ?? me.handle}
                size="large"
              />
            </View>
            <PrimaryButton
              label={t('profile.avatar.choosePhoto')}
              disabled={submission.busy}
              onPress={() => void apply(() => profile.avatar.choosePhoto())}
            />
            <FormMessage tone={feedback?.tone ?? 'error'} message={feedback?.message} />
            {canRetryPhoto ? (
              <OutlineButton
                label={t('profile.avatar.retryPhoto')}
                disabled={submission.busy}
                onPress={() => void apply(() => profile.avatar.retryPhoto())}
              />
            ) : null}
            <SectionTitle title={t('profile.avatar.presets')} />
            <View accessibilityRole="radiogroup" style={styles.presets}>
              {AVATAR_PRESETS.map((preset, index) => {
                const selected = me.avatarPreset === preset;

                return (
                  <Pressable
                    key={preset}
                    accessibilityLabel={fill('profile.avatar.preset', { number: index + 1 })}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected, disabled: submission.busy }}
                    disabled={submission.busy}
                    onPress={() => void apply(() => profile.avatar.choosePreset(preset))}
                    style={[styles.preset, selected && styles.selectedPreset]}
                  >
                    <Avatar
                      avatar={null}
                      preset={preset}
                      name={me.displayName ?? me.handle}
                      size="medium"
                    />
                  </Pressable>
                );
              })}
            </View>
            {me.avatar === null && me.avatarPreset === null ? null : (
              <TextButton
                label={t('profile.avatar.remove')}
                onPress={() => void apply(() => profile.avatar.remove())}
              />
            )}
          </View>
        )}
      </RemoteView>
    </ProfileScreenFrame>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: spacing.lg,
  },
  preview: {
    alignItems: 'center',
  },
  presets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  preset: {
    borderColor: colors.paper,
    borderRadius: radii.full,
    borderWidth: sizes.profileAvatarRing,
  },
  selectedPreset: {
    borderColor: colors.primary,
  },
});
