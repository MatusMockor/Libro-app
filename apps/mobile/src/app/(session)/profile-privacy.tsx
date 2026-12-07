import { useRouter } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Outcome } from '../../auth/outcome';
import { FormMessage } from '../../components/form-message';
import { OutlineButton } from '../../components/outline-button';
import { CardText } from '../../components/profile/card-text';
import { ProfileScreenFrame } from '../../components/profile/profile-screen-frame';
import { RemoteView } from '../../components/profile/remote-view';
import { SegmentedControl, type Segment } from '../../components/profile/segmented-control';
import { t, type MessageKey } from '../../i18n';
import {
  loadPrivacy,
  READING_PRIVACY_KEYS,
  type PrivacyState,
  type ReadingPrivacyKey,
} from '../../profile/privacy';
import { profileMessageOf } from '../../profile/profile-problem-messages';
import type { FollowListsVisibility, ReadingPrivacy } from '../../profile/profile-types';
import { useRemote } from '../../profile/use-remote';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';
import { colors, spacing, typography } from '../../theme/tokens';

type Audience = ReadingPrivacy[ReadingPrivacyKey];

const READING_LABELS: Readonly<Record<ReadingPrivacyKey, MessageKey>> = {
  liveSessions: 'profile.privacy.liveSessions',
  readingActivity: 'profile.privacy.readingActivity',
  forest: 'profile.privacy.forest',
};

const AUDIENCES: readonly Segment<Audience>[] = [
  { key: 'followers', label: t('profile.privacy.followers') },
  { key: 'nobody', label: t('profile.privacy.nobody') },
];

const FOLLOW_LIST_AUDIENCES: readonly Segment<FollowListsVisibility>[] = [
  { key: 'everyone', label: t('profile.privacy.everyone') },
  { key: 'nobody', label: t('profile.privacy.nobody') },
];

export default function PrivacyScreen() {
  const router = useRouter();
  const { profile } = useAppServices();
  const submission = useSubmission();
  const [message, setMessage] = useState<string | undefined>(undefined);
  const privacy = useRemote(
    useCallback(() => loadPrivacy(profile.privacy, profile.profiles), [profile]),
  );

  const save = <T,>(
    change: () => Promise<Outcome<T>>,
    apply: (state: PrivacyState, value: T) => PrivacyState,
  ) =>
    submission.run(async () => {
      setMessage(undefined);
      const outcome = await change();
      if (!outcome.ok) {
        const key = profileMessageOf(outcome.problem);
        setMessage(key === undefined ? undefined : t(key));

        return;
      }

      privacy.update((state) => apply(state, outcome.value));
    });

  return (
    <ProfileScreenFrame title={t('profile.privacy.title')}>
      <CardText>{t('profile.privacy.intro')}</CardText>
      <FormMessage message={message} />
      <RemoteView remote={privacy} failedMessage={t('profile.privacy.loadFailed')}>
        {(state) => (
          <View style={styles.settings}>
            {READING_PRIVACY_KEYS.map((key) => (
              <Setting key={key} label={t(READING_LABELS[key])}>
                <SegmentedControl
                  label={t(READING_LABELS[key])}
                  role="radio"
                  disabled={submission.busy}
                  testID={`privacy-${key}`}
                  segments={AUDIENCES}
                  selected={known(AUDIENCES, state.reading[key])}
                  onSelect={(audience) =>
                    void save(
                      () => profile.privacy.updateReadingPrivacy({ [key]: audience }),
                      (latest, reading) => ({ ...latest, reading }),
                    )
                  }
                />
              </Setting>
            ))}
            <Setting label={t('profile.privacy.followLists')}>
              <SegmentedControl
                label={t('profile.privacy.followLists')}
                role="radio"
                disabled={submission.busy}
                testID="privacy-followLists"
                segments={FOLLOW_LIST_AUDIENCES}
                selected={known(FOLLOW_LIST_AUDIENCES, state.followLists)}
                onSelect={(audience) =>
                  void save(
                    () => profile.profiles.update({ followListsVisibility: audience }),
                    (latest, own) => ({ ...latest, followLists: own.followListsVisibility }),
                  )
                }
              />
            </Setting>
          </View>
        )}
      </RemoteView>
      <OutlineButton
        label={t('profile.privacy.blocked')}
        onPress={() => {
          router.push('/profile-blocked');
        }}
      />
    </ProfileScreenFrame>
  );
}

function Setting({ label, children }: { readonly label: string; readonly children: ReactNode }) {
  return (
    <View style={styles.setting}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

function known<K extends string>(segments: readonly Segment<K>[], value: string): K | undefined {
  return segments.find((segment) => segment.key === value)?.key;
}

const styles = StyleSheet.create({
  settings: {
    gap: spacing.xl,
  },
  setting: {
    gap: spacing.sm,
  },
  label: {
    ...typography.label,
    color: colors.text,
  },
});
