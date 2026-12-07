import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import type { ClubEvent } from '../../club-events/club-events';
import { eventStateOf } from '../../club-events/event-timing';
import { bookTitle, formatDateTime } from '../../home/format';
import { useMountTime } from '../../home/use-mount-time';
import { t } from '../../i18n';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { Card } from './card';

interface EventCardProps {
  readonly event: ClubEvent;
}

export function EventCard({ event }: EventCardProps) {
  const router = useRouter();
  const now = useMountTime();
  const state = eventStateOf(event, now);

  return (
    <Card
      accessibilityLabel={event.title}
      onPress={() => {
        router.push(`/club-events/${event.id}`);
      }}
    >
      {state === 'cancelled' ? <Text style={styles.cancelled}>{t('events.cancelled')}</Text> : null}
      <Text style={styles.title}>{event.title}</Text>
      <Text style={styles.when}>{formatDateTime(event.startsAt)}</Text>
      <Text style={styles.meta}>{event.placeName}</Text>
      {event.book === null ? null : (
        <Text style={styles.meta}>
          {t('events.aboutBook').replace('{book}', bookTitle(event.book))}
        </Text>
      )}
      <View style={styles.footer}>
        <Text style={styles.meta}>
          {t('events.counts')
            .replace('{going}', event.goingCount.toString())
            .replace('{maybe}', event.maybeCount.toString())}
        </Text>
        <AttendanceBadge attendance={event.myAttendance} />
      </View>
    </Card>
  );
}

interface AttendanceBadgeProps {
  readonly attendance: ClubEvent['myAttendance'];
}

function AttendanceBadge({ attendance }: AttendanceBadgeProps) {
  if (attendance === 'going') {
    return <Text style={styles.badge}>{t('events.youAreGoing')}</Text>;
  }

  if (attendance === 'maybe') {
    return <Text style={styles.badge}>{t('events.youMayGo')}</Text>;
  }

  return null;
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
