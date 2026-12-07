import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../../api';
import { DetailFrame } from '../../../components/home/detail-frame';
import { GroupMemberRow } from '../../../components/home/group-member-row';
import { SmallButton } from '../../../components/home/small-button';
import { InlineProblem, RemoteView } from '../../../components/home/state-views';
import { bookAuthors, bookTitle } from '../../../home/format';
import { loadGroupView, type GroupView } from '../../../home/group-view';
import { useRemote } from '../../../home/use-remote';
import { t } from '../../../i18n';
import { useAppServices } from '../../../services/app-services-context';
import { useSubmission } from '../../../services/use-submission';
import { colors, spacing, typography } from '../../../theme/tokens';

export default function ReadingGroupScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { home } = useAppServices();
  const load = useCallback(() => loadGroupView(home.liveReading, sessionId), [home, sessionId]);
  const remote = useRemote(load);

  return (
    <DetailFrame title={t('home.groupTitle')}>
      <RemoteView remote={remote}>
        {(view) => <GroupDetails view={view} sessionId={sessionId} onChanged={remote.reload} />}
      </RemoteView>
    </DetailFrame>
  );
}

interface GroupDetailsProps {
  readonly view: GroupView;
  readonly sessionId: string;
  readonly onChanged: () => Promise<void>;
}

function GroupDetails({ view, sessionId, onChanged }: GroupDetailsProps) {
  const { group } = view;
  const title = bookTitle(group.book);
  const authors = bookAuthors(group.book);

  return (
    <View style={styles.details}>
      <View>
        <Text style={styles.book}>{title}</Text>
        {authors === undefined ? null : <Text style={styles.meta}>{authors}</Text>}
      </View>
      <View>
        {group.host === null ? null : (
          <GroupMemberRow
            member={group.host}
            host
            mine={group.host.sessionId === view.mySessionId}
            bookTitle={title}
          />
        )}
        {group.participants.map((member) => (
          <GroupMemberRow
            key={member.sessionId}
            member={member}
            host={false}
            mine={member.sessionId === view.mySessionId}
            bookTitle={title}
          />
        ))}
      </View>
      {group.participants.length === 0 ? (
        <Text style={styles.meta}>{t('home.groupAlone')}</Text>
      ) : null}
      <GroupAction view={view} sessionId={sessionId} onChanged={onChanged} />
    </View>
  );
}

function GroupAction({ view, sessionId, onChanged }: GroupDetailsProps) {
  const router = useRouter();
  const { home } = useAppServices();
  const submission = useSubmission();
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);
  const { role, mySessionId } = view;

  if (role === 'host') {
    return <Text style={styles.meta}>{t('home.youHost')}</Text>;
  }

  const join = () =>
    void submission.run(async () => {
      setProblem(undefined);
      const outcome = await home.liveReading.join(sessionId);
      if (!outcome.ok) {
        setProblem(outcome.problem);
        return;
      }

      router.push('/reading-session');
    });

  const leave = (ownSessionId: string) =>
    void submission.run(async () => {
      setProblem(undefined);
      const outcome = await home.liveReading.leave(ownSessionId);
      if (!outcome.ok) {
        setProblem(outcome.problem);
        return;
      }

      await onChanged();
    });

  return (
    <View style={styles.action}>
      {role === 'participant' && mySessionId !== undefined ? (
        <SmallButton
          label={t('home.leaveGroup')}
          disabled={submission.busy}
          onPress={() => {
            leave(mySessionId);
          }}
        />
      ) : (
        <SmallButton
          label={t('home.join')}
          tone="primary"
          disabled={submission.busy}
          onPress={join}
        />
      )}
      <InlineProblem problem={problem} />
    </View>
  );
}

const styles = StyleSheet.create({
  details: {
    gap: spacing.lg,
  },
  book: {
    ...typography.heading,
    color: colors.text,
  },
  meta: {
    ...typography.body,
    color: colors.textSecondary,
  },
  action: {
    gap: spacing.sm,
  },
});
