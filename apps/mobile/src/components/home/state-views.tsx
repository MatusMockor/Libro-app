import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../api';
import { homeMessageOf } from '../../home/home-problem-messages';
import type { PagedList } from '../../data/use-paged-list';
import type { Remote } from '../../data/use-remote';
import { t } from '../../i18n';
import { colors, spacing, typography } from '../../theme/tokens';
import { SmallButton } from './small-button';

export function LoadingState() {
  return (
    <View style={styles.box}>
      <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />
    </View>
  );
}

interface ProblemStateProps {
  readonly problem: ApiProblem;
  readonly onRetry: () => void;
}

export function ProblemState({ problem, onRetry }: ProblemStateProps) {
  const message = homeMessageOf(problem);
  if (message === undefined) {
    return null;
  }

  return (
    <View style={styles.box}>
      <Text role="alert" style={styles.problem}>
        {message}
      </Text>
      <SmallButton label={t('home.retry')} onPress={onRetry} />
    </View>
  );
}

interface ListProblemStateProps {
  readonly list: Pick<PagedList<unknown>, 'status' | 'problem' | 'retry' | 'retryFailed'>;
}

export function ListProblemState({ list }: ListProblemStateProps) {
  if (list.problem === undefined) {
    return null;
  }

  const retry = list.status === 'failed' ? list.retry : () => void list.retryFailed();

  return <ProblemState problem={list.problem} onRetry={retry} />;
}

interface EmptyStateProps {
  readonly message: string;
}

export function EmptyState({ message }: EmptyStateProps) {
  return (
    <View style={styles.box}>
      <Text style={styles.empty}>{message}</Text>
    </View>
  );
}

interface InlineProblemProps {
  readonly problem: ApiProblem | undefined;
}

export function InlineProblem({ problem }: InlineProblemProps) {
  const message = problem === undefined ? undefined : homeMessageOf(problem);
  if (message === undefined) {
    return null;
  }

  return (
    <Text accessibilityLiveRegion="polite" role="alert" style={styles.inline}>
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
  },
  problem: {
    ...typography.body,
    color: colors.error,
    textAlign: 'center',
  },
  empty: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  inline: {
    ...typography.caption,
    color: colors.error,
  },
  refreshProblem: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  refreshText: {
    ...typography.body,
    color: colors.textSecondary,
  },
});

interface RemoteViewProps<T> {
  readonly remote: Remote<T>;
  readonly children: (value: T) => ReactNode;
}

export function RemoteView<T>({ remote, children }: RemoteViewProps<T>) {
  if (remote.state.status === 'loading') {
    return <LoadingState />;
  }

  if (remote.state.status === 'failed') {
    return <ProblemState problem={remote.state.problem} onRetry={remote.retry} />;
  }

  return (
    <>
      {children(remote.state.value)}
      <RefreshProblem problem={remote.refreshProblem} onRetry={() => void remote.reload()} />
    </>
  );
}

interface RefreshProblemProps {
  readonly problem: ApiProblem | undefined;
  readonly onRetry: () => void;
}

function RefreshProblem({ problem, onRetry }: RefreshProblemProps) {
  if (problem === undefined) {
    return null;
  }

  return (
    <View style={styles.refreshProblem}>
      <Text style={styles.refreshText}>{t('home.refreshFailed')}</Text>
      <InlineProblem problem={problem} />
      <SmallButton label={t('home.retry')} onPress={onRetry} />
    </View>
  );
}
