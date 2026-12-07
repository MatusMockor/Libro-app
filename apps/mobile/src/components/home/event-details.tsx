import { useRouter } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { ClubEvent } from '../../club-events/club-events';
import { eventStateOf, type EventState } from '../../club-events/event-timing';
import {
  bookAuthors,
  bookTitle,
  formatDate,
  formatDateTime,
  formatTime,
  readerName,
} from '../../home/format';
import { useMountTime } from '../../home/use-mount-time';
import { t, type MessageKey } from '../../i18n';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { RsvpButtons } from './rsvp-buttons';
import { SmallButton } from './small-button';

interface EventDetailsProps {
  readonly event: ClubEvent;
  readonly onChanged: () => Promise<void>;
}

const STATE_NOTICES: Readonly<Record<EventState, MessageKey | undefined>> = {
  open: undefined,
  cancelled: 'events.cancelledNotice',
  ended: 'events.endedNotice',
};

export function EventDetails({ event, onChanged }: EventDetailsProps) {
  const router = useRouter();
  const now = useMountTime();
  const state = eventStateOf(event, now);
  const notice = STATE_NOTICES[state];
  const authors = bookAuthors(event.book);

  return (
    <View style={styles.details}>
      {notice === undefined ? null : <Text style={styles.notice}>{t(notice)}</Text>}
      {event.photo === null ? null : (
        <Image
          accessibilityIgnoresInvertColors
          accessibilityLabel={t('events.photo')}
          source={{ uri: event.photo.variants.medium.url }}
          style={[styles.photo, { aspectRatio: aspectRatioOf(event.photo) }]}
        />
      )}
      <Fact label={t('events.when')} value={whenOf(event)} />
      <Fact
        label={t('events.where')}
        value={[event.placeName, event.placeAddress].filter(isText).join('\n')}
      />
      {event.book === null ? null : (
        <Fact
          label={t('events.book')}
          value={[bookTitle(event.book), authors].filter(isText).join(' · ')}
        />
      )}
      {event.description === null ? null : <Text style={styles.body}>{event.description}</Text>}
      <Fact label={t('events.whoGoes')} value={attendanceSummary(event)} />
      <SmallButton
        label={t('events.attendees')}
        onPress={() => {
          router.push(`/club-events/${event.id}/attendees`);
        }}
      />
      {state === 'open' ? <RsvpButtons event={event} onAnswered={onChanged} /> : null}
    </View>
  );
}

function Fact({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.body}>{value}</Text>
    </View>
  );
}

function whenOf(event: ClubEvent): string {
  if (event.endsAt === null) {
    return formatDateTime(event.startsAt);
  }

  if (formatDate(event.startsAt) === formatDate(event.endsAt)) {
    return `${formatDateTime(event.startsAt)} - ${formatTime(event.endsAt)}`;
  }

  return `${formatDateTime(event.startsAt)} - ${formatDateTime(event.endsAt)}`;
}

function attendanceSummary(event: ClubEvent): string {
  const counts = t('events.counts')
    .replace('{going}', event.goingCount.toString())
    .replace('{maybe}', event.maybeCount.toString());
  const capacity =
    event.capacity === null
      ? undefined
      : t('events.capacity').replace('{capacity}', event.capacity.toString());
  const names =
    event.attendeesPreview.length === 0
      ? undefined
      : event.attendeesPreview.map((profile) => readerName(profile)).join(', ');

  return [counts, capacity, names].filter(isText).join('\n');
}

function aspectRatioOf(photo: NonNullable<ClubEvent['photo']>): number {
  if (photo.width <= 0 || photo.height <= 0) {
    return 1;
  }

  return photo.width / photo.height;
}

function isText(value: string | null | undefined): value is string {
  return value !== null && value !== undefined && value !== '';
}

const styles = StyleSheet.create({
  details: {
    gap: spacing.lg,
  },
  notice: {
    ...typography.label,
    borderRadius: radii.md,
    padding: spacing.md,
    backgroundColor: colors.errorSurface,
    color: colors.error,
  },
  photo: {
    width: '100%',
    borderRadius: radii.lg,
    backgroundColor: colors.line,
  },
  fact: {
    gap: spacing.xxs,
  },
  factLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
});
