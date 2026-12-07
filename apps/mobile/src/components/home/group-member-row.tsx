import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { readerName } from '../../home/format';
import type { ReadingGroupMember } from '../../home/live-reading';
import { t } from '../../i18n';
import { colors, sizes, spacing, typography } from '../../theme/tokens';
import { ReaderLabel } from './reader-label';
import { SmallButton } from './small-button';

interface GroupMemberRowProps {
  readonly member: ReadingGroupMember;
  readonly host: boolean;
  readonly mine: boolean;
  readonly bookTitle: string;
}

export function GroupMemberRow({ member, host, mine, bookTitle }: GroupMemberRowProps) {
  const router = useRouter();
  const facts = [
    host ? t('home.groupHost') : undefined,
    member.status === 'paused' ? t('home.paused') : undefined,
    member.place ?? undefined,
    member.progressPage === null
      ? undefined
      : t('home.onPage').replace('{page}', member.progressPage.toString()),
  ].filter((fact): fact is string => fact !== undefined);

  return (
    <View style={styles.row}>
      <ReaderLabel profile={member.reader} />
      {facts.length === 0 ? null : <Text style={styles.meta}>{facts.join(' · ')}</Text>}
      {mine ? (
        <Text style={styles.mine}>{t('home.thatsYou')}</Text>
      ) : (
        <SmallButton
          label={t('feed.addInsight')}
          accessibilityLabel={t('feed.addInsightFor').replace('{name}', readerName(member.reader))}
          onPress={() => {
            router.push(`/insight/${member.readingId}?book=${encodeURIComponent(bookTitle)}`);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderBottomColor: colors.line,
    borderBottomWidth: sizes.hairline,
  },
  meta: {
    ...typography.body,
    color: colors.textSecondary,
  },
  mine: {
    ...typography.caption,
    color: colors.textMuted,
  },
});
