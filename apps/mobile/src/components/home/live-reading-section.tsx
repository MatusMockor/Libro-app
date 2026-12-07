import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../api';
import type { LiveSession, OwnReadingSession } from '../../home/live-reading';
import { useRefreshMember, type RefreshGroup } from '../../home/refresh-group';
import { useFocusVisit } from '../../navigation/use-focus-visit';
import { usePagedList } from '../../data/use-paged-list';
import { useRemote, type Remote } from '../../data/use-remote';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';
import { colors, spacing, typography } from '../../theme/tokens';
import { LiveSessionCard, type LiveSessionAction } from './live-session-card';
import { LoadMore } from './load-more';
import { Section } from './section';
import { SmallButton } from './small-button';
import { EmptyState, InlineProblem, ListProblemState, LoadingState } from './state-views';

interface LiveReadingSectionProps {
  readonly refreshGroup: RefreshGroup;
}

interface JoinProblem {
  readonly sessionId: string;
  readonly problem: ApiProblem;
}

function sessionKey(session: LiveSession): string {
  return session.sessionId;
}

export function LiveReadingSection({ refreshGroup }: LiveReadingSectionProps) {
  const router = useRouter();
  const { home } = useAppServices();
  const load = useCallback((offset: number | undefined) => home.liveReading.live(offset), [home]);
  const list = usePagedList(load, sessionKey);
  const current = useRemote(useCallback(() => home.liveReading.current(), [home]));
  useRefreshMember(refreshGroup, list.reload);
  useRefreshMember(refreshGroup, current.reload);
  const submission = useSubmission();
  const beginVisit = useFocusVisit();
  const [joinProblem, setJoinProblem] = useState<JoinProblem | undefined>(undefined);
  const ownSessionKnown = current.state.status === 'loaded' && current.refreshProblem === undefined;
  const openSession = current.state.status === 'loaded' ? current.state.value : undefined;

  const join = (sessionId: string) =>
    void submission.run(async () => {
      const stillHere = beginVisit();
      setJoinProblem(undefined);
      const outcome = await home.liveReading.join(sessionId);
      if (!outcome.ok) {
        setJoinProblem({ sessionId, problem: outcome.problem });
        return;
      }

      if (stillHere()) {
        router.push(`/reading-session/${outcome.value.id}`);
      }
    });

  const actionOf = (session: LiveSession): LiveSessionAction => {
    if (session.joinedByMe) {
      return 'joined';
    }

    if (!ownSessionKnown) {
      return 'unknown';
    }

    return openSession === undefined ? 'join' : 'return';
  };

  return (
    <Section title={t('home.liveTitle')}>
      {list.status === 'loading' ? <LoadingState /> : null}
      {list.problem !== undefined && list.items.length === 0 ? (
        <ListProblemState list={list} />
      ) : null}
      {list.status === 'loaded' &&
      list.problem === undefined &&
      list.items.length === 0 &&
      !list.hasMore ? (
        <EmptyState message={t('home.liveEmpty')} />
      ) : null}
      {list.items.length > 0 ? <OwnSessionUnknown current={current} /> : null}
      <View style={styles.list}>
        {list.items.map((session) => (
          <LiveSessionCard
            key={session.sessionId}
            session={session}
            action={actionOf(session)}
            joining={submission.busy}
            problem={joinProblem?.sessionId === session.sessionId ? joinProblem.problem : undefined}
            onJoin={() => {
              join(session.sessionId);
            }}
            onReturn={() => {
              router.push('/reading-session');
            }}
            onOpenGroup={() => {
              router.push(`/reading-groups/${session.sessionId}`);
            }}
          />
        ))}
      </View>
      <LoadMore list={list} />
    </Section>
  );
}

function OwnSessionUnknown({
  current,
}: {
  readonly current: Remote<OwnReadingSession | undefined>;
}) {
  const problem =
    current.state.status === 'failed' ? current.state.problem : current.refreshProblem;
  if (problem === undefined) {
    return null;
  }

  return (
    <View style={styles.unknown}>
      <Text style={styles.unknownText}>{t('home.ownSessionUnknown')}</Text>
      <InlineProblem problem={problem} />
      <SmallButton label={t('home.retry')} onPress={() => void current.reload()} />
    </View>
  );
}

const styles = StyleSheet.create({
  unknown: {
    gap: spacing.sm,
  },
  unknownText: {
    ...typography.body,
    color: colors.textSecondary,
  },
  list: {
    gap: spacing.md,
  },
});
