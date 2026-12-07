import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import type { ClubEvent } from '../../club-events/club-events';
import { effectiveEndOf, eventStateOf, type EventState } from '../../club-events/event-timing';
import {
  bookLine,
  formatPeriod,
  isText,
  joinList,
  readerName,
  translateWith,
} from '../../home/format';
import { useClock } from '../../home/use-clock';
import { t, type MessageKey } from '../../i18n';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { Photo } from './photo';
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
  const now = useClock(effectiveEndOf(event));
  const state = eventStateOf(event, now);
  const notice = STATE_NOTICES[state];

  return (
    <View style={styles.details}>
      {notice === undefined ? null : <Text style={styles.notice}>{t(notice)}</Text>}
      {event.photo === null ? null : (
        <Photo
          photo={event.photo}
          label={t('events.photo')}
          onRetry={() => {
            void onChanged();
          }}
        />
      )}
      <Fact label={t('events.when')} value={formatPeriod(event.startsAt, event.endsAt)} />
      <Fact
        label={t('events.where')}
        value={[event.placeName, event.placeAddress].filter(isText).join('\n')}
      />
      {event.book === null ? null : <Fact label={t('events.book')} value={bookLine(event.book)} />}
      {event.description === null ? null : <Text style={styles.body}>{event.description}</Text>}
      <Fact label={t('events.whoGoes')} value={attendanceSummary(event)} />
      <SmallButton
        label={t('events.attendees')}
        onPress={() => {
          router.push(`/club-events/${event.id}/attendees`);
        }}
      />
      <RsvpButtons event={event} open={state === 'open'} onAnswered={onChanged} />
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

function attendanceSummary(event: ClubEvent): string {
  const counts = translateWith('events.counts', {
    going: event.goingCount,
    maybe: event.maybeCount,
  });
  const capacity =
    event.capacity === null
      ? undefined
      : translateWith('events.capacity', { capacity: event.capacity });
  const names =
    event.attendeesPreview.length === 0
      ? undefined
      : joinList(event.attendeesPreview.map((profile) => readerName(profile)));

  return [counts, capacity, names].filter(isText).join('\n');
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
