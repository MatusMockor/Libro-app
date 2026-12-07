import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ApiProblem } from '../../api';
import type { LiveSession } from '../../home/live-reading';
import { usePagedList } from '../../home/use-paged-list';
import { useReloadOn } from '../../home/use-reload-on';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';
import { spacing } from '../../theme/tokens';
import { LiveSessionCard } from './live-session-card';
import { LoadMore } from './load-more';
import { Section } from './section';
import { EmptyState, LoadingState, ProblemState } from './state-views';

interface LiveReadingSectionProps {
  readonly refreshTrigger: number;
}

interface JoinProblem {
  readonly sessionId: string;
  readonly problem: ApiProblem;
}

function sessionKey(session: LiveSession): string {
  return session.sessionId;
}

export function LiveReadingSection({ refreshTrigger }: LiveReadingSectionProps) {
  const router = useRouter();
  const { home } = useAppServices();
  const load = useCallback((offset: number | undefined) => home.liveReading.live(offset), [home]);
  const list = usePagedList(load, sessionKey);
  useReloadOn(refreshTrigger, list.reload);
  const submission = useSubmission();
  const [joinProblem, setJoinProblem] = useState<JoinProblem | undefined>(undefined);

  const join = (sessionId: string) =>
    void submission.run(async () => {
      setJoinProblem(undefined);
      const outcome = await home.liveReading.join(sessionId);
      if (!outcome.ok) {
        setJoinProblem({ sessionId, problem: outcome.problem });
        return;
      }

      router.push('/reading-session');
    });

  return (
    <Section title={t('home.liveTitle')}>
      {list.status === 'loading' ? <LoadingState /> : null}
      {list.status === 'failed' && list.problem !== undefined ? (
        <ProblemState problem={list.problem} onRetry={list.retry} />
      ) : null}
      {list.status === 'ready' && list.items.length === 0 ? (
        <EmptyState message={t('home.liveEmpty')} />
      ) : null}
      <View style={styles.list}>
        {list.items.map((session) => (
          <LiveSessionCard
            key={session.sessionId}
            session={session}
            joining={submission.busy}
            problem={joinProblem?.sessionId === session.sessionId ? joinProblem.problem : undefined}
            onJoin={() => {
              join(session.sessionId);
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

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
});
