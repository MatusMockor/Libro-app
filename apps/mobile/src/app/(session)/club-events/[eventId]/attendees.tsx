import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { ChipTabs } from '../../../../components/home/chip-tabs';
import { DetailFrame } from '../../../../components/home/detail-frame';
import { LoadMore } from '../../../../components/home/load-more';
import { ReaderLabel } from '../../../../components/home/reader-label';
import {
  EmptyState,
  LoadingState,
  ListProblemState,
} from '../../../../components/home/state-views';
import type { AttendanceStatus, ClubEventAttendee } from '../../../../club-events/club-events';
import { formatDate } from '../../../../data/format';
import { CLUB_EVENT_NOT_FOUND } from '../../../../data/not-found';
import { usePagedList, type PagedList } from '../../../../data/use-paged-list';
import { usePullToRefresh } from '../../../../home/use-pull-to-refresh';
import { t } from '../../../../i18n';
import { useAppServices } from '../../../../services/app-services-context';
import { colors, sizes, spacing, typography } from '../../../../theme/tokens';

const STATUS_OPTIONS: readonly { readonly value: AttendanceStatus; readonly label: string }[] = [
  { value: 'going', label: t('events.goingList') },
  { value: 'maybe', label: t('events.maybeList') },
];

function attendeeKey(attendee: ClubEventAttendee): string {
  return attendee.userId;
}

export default function ClubEventAttendeesScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const { home } = useAppServices();
  const [status, setStatus] = useState<AttendanceStatus>('going');
  const load = useCallback(
    (offset: number | undefined) => home.clubEvents.attendees(eventId, status, offset),
    [home, eventId, status],
  );
  const list = usePagedList(load, attendeeKey, { notFound: CLUB_EVENT_NOT_FOUND });
  const pull = usePullToRefresh(list.reload);

  return (
    <DetailFrame
      title={t('events.attendeesTitle')}
      scroll={false}
      fallback={`/club-events/${eventId}`}
    >
      <FlatList
        contentContainerStyle={styles.content}
        data={list.items}
        keyExtractor={attendeeKey}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <ReaderLabel profile={item.user} />
            <Text style={styles.date}>{formatDate(item.respondedAt)}</Text>
          </View>
        )}
        ListHeaderComponent={
          <View style={styles.header}>
            <ChipTabs options={STATUS_OPTIONS} selected={status} onSelect={setStatus} />
          </View>
        }
        ListEmptyComponent={<AttendeesState list={list} />}
        ListFooterComponent={<LoadMore list={list} />}
        refreshControl={
          <RefreshControl
            colors={[colors.primary]}
            refreshing={pull.refreshing}
            tintColor={colors.primary}
            onRefresh={pull.onRefresh}
          />
        }
      />
    </DetailFrame>
  );
}

function AttendeesState({ list }: { readonly list: PagedList<ClubEventAttendee> }) {
  if (list.status === 'loading') {
    return <LoadingState />;
  }

  if (list.problem !== undefined && list.items.length === 0) {
    return <ListProblemState list={list} />;
  }

  return <EmptyState message={t('events.noAttendees')} />;
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.xl,
  },
  header: {
    paddingBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomColor: colors.line,
    borderBottomWidth: sizes.hairline,
  },
  date: {
    ...typography.caption,
    color: colors.textMuted,
  },
});
