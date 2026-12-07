import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import type { ClubEvent } from '../../club-events/club-events';
import { effectiveEndOf, eventStateOf } from '../../club-events/event-timing';
import { bookTitle, formatDateTime, joinList, translateWith } from '../../home/format';
import { useClock } from '../../home/use-clock';
import { t, type MessageKey } from '../../i18n';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { Card } from './card';

interface EventCardProps {
  readonly event: ClubEvent;
}

const ATTENDANCE_BADGES: Readonly<Record<string, MessageKey>> = {
  going: 'events.youAreGoing',
  maybe: 'events.youMayGo',
};

export function EventCard({ event }: EventCardProps) {
  const router = useRouter();
  const now = useClock(effectiveEndOf(event));
  const cancelled = eventStateOf(event, now) === 'cancelled';
  const when = formatDateTime(event.startsAt);
  const book =
    event.book === null
      ? undefined
      : translateWith('events.aboutBook', { book: bookTitle(event.book) });
  const counts = translateWith('events.counts', {
    going: event.goingCount,
    maybe: event.maybeCount,
  });
  const badge = badgeOf(event.myAttendance);
  const label = joinList(
    [
      cancelled ? t('events.cancelled') : undefined,
      event.title,
      when,
      event.placeName,
      book,
      counts,
      badge,
    ].filter((part): part is string => part !== undefined),
  );

  return (
    <Card
      accessibilityLabel={label}
      onPress={() => {
        router.push(`/club-events/${event.id}`);
      }}
    >
      {cancelled ? <Text style={styles.cancelled}>{t('events.cancelled')}</Text> : null}
      <Text style={styles.title}>{event.title}</Text>
      <Text style={styles.when}>{when}</Text>
      <Text style={styles.meta}>{event.placeName}</Text>
      {book === undefined ? null : <Text style={styles.meta}>{book}</Text>}
      <View style={styles.footer}>
        <Text style={styles.meta}>{counts}</Text>
        {badge === undefined ? null : <Text style={styles.badge}>{badge}</Text>}
      </View>
    </Card>
  );
}

function badgeOf(attendance: ClubEvent['myAttendance']): string | undefined {
  if (attendance === null || !Object.hasOwn(ATTENDANCE_BADGES, attendance)) {
    return undefined;
  }

  const key = ATTENDANCE_BADGES[attendance];

  return key === undefined ? undefined : t(key);
}

const styles = StyleSheet.create({
  title: {
    ...typography.heading,
    color: colors.text,
  },
  when: {
    ...typography.label,
    color: colors.primary,
  },
  meta: {
    ...typography.body,
    color: colors.textSecondary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  badge: {
    ...typography.caption,
    overflow: 'hidden',
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    backgroundColor: colors.leafLight,
    color: colors.text,
  },
  cancelled: {
    ...typography.label,
    color: colors.error,
  },
});
