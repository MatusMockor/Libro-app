import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../api';
import type { Outcome } from '../../auth/outcome';
import { t } from '../../i18n';
import { withFollowing } from '../../profile/person';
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
  readonly onChange: (profile: Profile) => void;
}

type BlockState = 'none' | 'confirming' | 'blocked';

export function FollowButton({ profile, submission, onChange }: FollowButtonProps) {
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

      onChange(withFollowing(profile, following));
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
  readonly submission: Submission;
  readonly onBlockedChange: (blocked: boolean) => void;
}

export function SafetyActions({ userId, submission, onBlockedChange }: SafetyActionsProps) {
  const router = useRouter();
  const { profile: services } = useAppServices();
  const [blockState, setBlockState] = useState<BlockState>('none');
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);

  const run = (action: () => Promise<Outcome<void>>, next: BlockState) =>
    submission.run(async () => {
      setProblem(undefined);
      const outcome = await action();
      if (!outcome.ok) {
        setProblem(outcome.problem);

        return;
      }

      setBlockState(next);
      onBlockedChange(next === 'blocked');
    });

  return (
    <View style={styles.group}>
      {blockState === 'blocked' ? (
        <>
          <FormMessage tone="info" message={t('profile.block.done')} />
          <OutlineButton
            label={t('profile.unblock')}
            disabled={submission.busy}
            onPress={() => void run(() => services.social.unblock(userId), 'none')}
          />
        </>
      ) : null}
      {blockState === 'confirming' ? (
        <>
          <Text style={styles.confirm}>{t('profile.block.confirm')}</Text>
          <PrimaryButton
            label={t('profile.block.confirmAction')}
            disabled={submission.busy}
            onPress={() => void run(() => services.social.block(userId), 'blocked')}
          />
          <TextButton
            label={t('profile.block.cancel')}
            onPress={() => {
              setBlockState('none');
            }}
          />
        </>
      ) : null}
      {blockState === 'none' ? (
        <TextButton
          label={t('profile.block.action')}
          onPress={() => {
            setBlockState('confirming');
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
