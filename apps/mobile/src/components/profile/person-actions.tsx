import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../api';
import type { Outcome } from '../../auth/outcome';
import { t } from '../../i18n';
import { profileMessageOf } from '../../profile/profile-problem-messages';
import type { Profile } from '../../profile/profile-types';
import { useAppServices } from '../../services/app-services-context';
import type { Submission } from '../../services/use-submission';
import { colors, spacing, typography } from '../../theme/tokens';
import { FormMessage } from '../form-message';
import { OutlineButton } from '../outline-button';
import { PrimaryButton } from '../primary-button';
import { TextButton } from '../text-button';

interface FollowButtonProps {
  readonly profile: Profile;
  readonly submission: Submission;
  readonly onFollowingChange: (following: boolean) => void;
}

export function FollowButton({ profile, submission, onFollowingChange }: FollowButtonProps) {
  const { profile: services } = useAppServices();
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);

  const toggle = () =>
    submission.run(async () => {
      setProblem(undefined);
      const following = !profile.followedByMe;
      const outcome = following
        ? await services.social.follow(profile.userId)
        : await services.social.unfollow(profile.userId);
      if (!outcome.ok) {
        setProblem(outcome.problem);

        return;
      }

      onFollowingChange(following);
    });

  return (
    <View style={styles.group}>
      {profile.followedByMe ? (
        <OutlineButton
          label={t('profile.unfollow')}
          disabled={submission.busy}
          onPress={() => void toggle()}
        />
      ) : (
        <PrimaryButton
          label={t('profile.follow')}
          disabled={submission.busy}
          onPress={() => void toggle()}
        />
      )}
      <ProblemMessage problem={problem} />
    </View>
  );
}

interface SafetyActionsProps {
  readonly userId: string;
  readonly blocked: boolean;
  readonly submission: Submission;
  readonly onBlockedChange: (blocked: boolean) => void;
}

export function SafetyActions({
  userId,
  blocked,
  submission,
  onBlockedChange,
}: SafetyActionsProps) {
  const router = useRouter();
  const { profile: services } = useAppServices();
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);

  const run = (action: () => Promise<Outcome<void>>, next: boolean) =>
    submission.run(async () => {
      setProblem(undefined);
      const outcome = await action();
      if (!outcome.ok) {
        setProblem(outcome.problem);

        return;
      }

      setConfirming(false);
      onBlockedChange(next);
    });

  return (
    <View style={styles.group}>
      {blocked ? (
        <>
          <FormMessage tone="info" message={t('profile.block.done')} />
          <OutlineButton
            label={t('profile.unblock')}
            disabled={submission.busy}
            onPress={() => void run(() => services.social.unblock(userId), false)}
          />
        </>
      ) : null}
      {!blocked && confirming ? (
        <>
          <Text style={styles.confirm}>{t('profile.block.confirm')}</Text>
          <PrimaryButton
            label={t('profile.block.confirmAction')}
            disabled={submission.busy}
            onPress={() => void run(() => services.social.block(userId), true)}
          />
          <TextButton
            label={t('profile.block.cancel')}
            disabled={submission.busy}
            onPress={() => {
              setConfirming(false);
            }}
          />
        </>
      ) : null}
      {!blocked && !confirming ? (
        <TextButton
          label={t('profile.block.action')}
          disabled={submission.busy}
          onPress={() => {
            setConfirming(true);
          }}
        />
      ) : null}
      <ProblemMessage problem={problem} />
      <TextButton
        label={t('profile.report.action')}
        onPress={() => {
          router.push({ pathname: '/people/[userId]/report', params: { userId } });
        }}
      />
    </View>
  );
}

function ProblemMessage({ problem }: { readonly problem: ApiProblem | undefined }) {
  const key = problem === undefined ? undefined : profileMessageOf(problem);

  return <FormMessage message={key === undefined ? undefined : t(key)} />;
}

const styles = StyleSheet.create({
  group: {
    gap: spacing.sm,
  },
  confirm: {
    ...typography.body,
    color: colors.textSecondary,
  },
});
