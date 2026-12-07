import { StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../api';
import { bookAuthors, bookTitle, joinFacts, readerName, fill } from '../../data/format';
import type { LiveSession } from '../../home/live-reading';
import { t } from '../../i18n';
import { colors, spacing, typography } from '../../theme/tokens';
import { Card } from './card';
import { ReaderLabel } from './reader-label';
import { SmallButton } from './small-button';
import { InlineProblem } from './state-views';

export type LiveSessionAction = 'join' | 'return' | 'joined' | 'unknown';

interface LiveSessionCardProps {
  readonly session: LiveSession;
  readonly action: LiveSessionAction;
  readonly joining: boolean;
  readonly problem: ApiProblem | undefined;
  readonly onJoin: () => void;
  readonly onReturn: () => void;
  readonly onOpenGroup: () => void;
}

export function LiveSessionCard({
  session,
  action,
  joining,
  problem,
  onJoin,
  onReturn,
  onOpenGroup,
}: LiveSessionCardProps) {
  const authors = bookAuthors(session.book);
  const name = readerName(session.host);

  return (
    <Card>
      <View style={styles.header}>
        <ReaderLabel profile={session.host} />
        {session.status === 'paused' ? <Text style={styles.paused}>{t('home.paused')}</Text> : null}
      </View>
      <Text style={styles.book}>{bookTitle(session.book)}</Text>
      {authors === undefined ? null : <Text style={styles.meta}>{authors}</Text>}
      <SessionFacts session={session} />
      <View style={styles.actions}>
        {action === 'joined' ? <Text style={styles.joined}>{t('home.joinedByMe')}</Text> : null}
        {action === 'join' ? (
          <SmallButton
            label={t('home.join')}
            tone="primary"
            disabled={joining}
            onPress={onJoin}
            accessibilityLabel={fill('home.joinReader', { name })}
          />
        ) : null}
        {action === 'return' || action === 'joined' ? (
          <SmallButton label={t('home.returnToReading')} tone="primary" onPress={onReturn} />
        ) : null}
        <SmallButton
          label={t('home.showGroup')}
          onPress={onOpenGroup}
          accessibilityLabel={fill('home.showGroupOf', { name })}
        />
      </View>
      <InlineProblem problem={problem} />
    </Card>
  );
}

function SessionFacts({ session }: { readonly session: LiveSession }) {
  const facts = joinFacts([
    session.place,
    session.progressPage === null ? undefined : fill('home.onPage', { page: session.progressPage }),
    session.participantCount > 0
      ? fill('home.participants', { count: session.participantCount })
      : undefined,
  ]);
  if (facts === '') {
    return null;
  }

  return <Text style={styles.meta}>{facts}</Text>;
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  paused: {
    ...typography.caption,
    color: colors.textMuted,
  },
  book: {
    ...typography.heading,
    color: colors.text,
  },
  meta: {
    ...typography.body,
    color: colors.textSecondary,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  joined: {
    ...typography.label,
    color: colors.leafDark,
  },
});
