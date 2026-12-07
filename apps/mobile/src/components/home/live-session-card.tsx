import { StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../api';
import { bookAuthors, bookTitle, readerName } from '../../home/format';
import type { LiveSession } from '../../home/live-reading';
import { t } from '../../i18n';
import { colors, spacing, typography } from '../../theme/tokens';
import { Card } from './card';
import { ReaderLabel } from './reader-label';
import { SmallButton } from './small-button';
import { InlineProblem } from './state-views';

interface LiveSessionCardProps {
  readonly session: LiveSession;
  readonly joining: boolean;
  readonly problem: ApiProblem | undefined;
  readonly onJoin: () => void;
  readonly onOpenGroup: () => void;
}

export function LiveSessionCard({
  session,
  joining,
  problem,
  onJoin,
  onOpenGroup,
}: LiveSessionCardProps) {
  const authors = bookAuthors(session.book);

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
        {session.joinedByMe ? (
          <Text style={styles.joined}>{t('home.joinedByMe')}</Text>
        ) : (
          <SmallButton
            label={t('home.join')}
            tone="primary"
            disabled={joining}
            onPress={onJoin}
            accessibilityLabel={t('home.joinReader').replace('{name}', readerName(session.host))}
          />
        )}
        <SmallButton
          label={t('home.showGroup')}
          onPress={onOpenGroup}
          accessibilityLabel={t('home.showGroupOf').replace('{name}', readerName(session.host))}
        />
      </View>
      <InlineProblem problem={problem} />
    </Card>
  );
}

function SessionFacts({ session }: { readonly session: LiveSession }) {
  const facts = [
    session.place,
    session.progressPage === null
      ? undefined
      : t('home.onPage').replace('{page}', session.progressPage.toString()),
    session.participantCount > 0
      ? t('home.participants').replace('{count}', session.participantCount.toString())
      : undefined,
  ].filter((fact): fact is string => fact !== undefined && fact !== null);
  if (facts.length === 0) {
    return null;
  }

  return <Text style={styles.meta}>{facts.join(' · ')}</Text>;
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
