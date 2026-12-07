import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { joinFacts, readerName, translateWith } from '../../home/format';
import type { ReadingGroupMember } from '../../home/live-reading';
import { t } from '../../i18n';
import { colors, sizes, spacing, typography } from '../../theme/tokens';
import { ReaderLabel } from './reader-label';
import { SmallButton } from './small-button';

const ENCOURAGEABLE_STATUSES: ReadonlySet<string> = new Set(['active', 'paused']);

interface GroupMemberRowProps {
  readonly member: ReadingGroupMember;
  readonly host: boolean;
  readonly mine: boolean;
  readonly canEncourage: boolean;
  readonly bookTitle: string;
}

export function GroupMemberRow({
  member,
  host,
  mine,
  canEncourage,
  bookTitle,
}: GroupMemberRowProps) {
  const router = useRouter();
  const facts = joinFacts([
    host ? t('home.groupHost') : undefined,
    member.status === 'paused' ? t('home.paused') : undefined,
    member.place,
    member.progressPage === null
      ? undefined
      : translateWith('home.onPage', { page: member.progressPage }),
  ]);
  const encourageable =
    canEncourage &&
    !mine &&
    member.reader.followedByMe &&
    ENCOURAGEABLE_STATUSES.has(member.status);

  return (
    <View style={styles.row}>
      <ReaderLabel profile={member.reader} />
      {facts === '' ? null : <Text style={styles.meta}>{facts}</Text>}
      {mine ? <Text style={styles.mine}>{t('home.thatsYou')}</Text> : null}
      {encourageable ? (
        <SmallButton
          label={t('feed.addInsight')}
          accessibilityLabel={translateWith('feed.addInsightFor', {
            name: readerName(member.reader),
          })}
          onPress={() => {
            router.push(`/insight/${member.readingId}?book=${encodeURIComponent(bookTitle)}`);
          }}
        />
      ) : null}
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
