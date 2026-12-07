import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { ChipTabs } from '../../../components/home/chip-tabs';
import { DetailFrame } from '../../../components/home/detail-frame';
import { EventCard } from '../../../components/home/event-card';
import { LoadMore } from '../../../components/home/load-more';
import { EmptyState, LoadingState, ProblemState } from '../../../components/home/state-views';
import type { ClubEvent, EventPeriod } from '../../../club-events/club-events';
import { usePagedList, type PagedList } from '../../../home/use-paged-list';
import { usePullToRefresh } from '../../../home/use-pull-to-refresh';
import { useRefreshOnReturn } from '../../../home/use-refresh-on-return';
import { t } from '../../../i18n';
import { useAppServices } from '../../../services/app-services-context';
import { colors, spacing } from '../../../theme/tokens';

const PERIOD_OPTIONS: readonly { readonly value: EventPeriod; readonly label: string }[] = [
  { value: 'upcoming', label: t('events.upcoming') },
  { value: 'past', label: t('events.past') },
];

function eventKey(event: ClubEvent): string {
  return event.id;
}

export default function ClubEventsScreen() {
  const { home } = useAppServices();
  const [period, setPeriod] = useState<EventPeriod>('upcoming');
  const load = useCallback(
    (offset: number | undefined) => home.clubEvents.list(period, offset),
    [home, period],
  );
  const list = usePagedList(load, eventKey);
  useRefreshOnReturn(list.reload);
  const pull = usePullToRefresh(list.reload);

  return (
    <DetailFrame title={t('events.listTitle')} scroll={false}>
      <FlatList
        contentContainerStyle={styles.content}
        data={list.items}
        keyExtractor={eventKey}
        renderItem={({ item }) => <EventCard event={item} />}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View style={styles.header}>
            <ChipTabs options={PERIOD_OPTIONS} selected={period} onSelect={setPeriod} />
          </View>
        }
        ListEmptyComponent={<EventsState list={list} period={period} />}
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

interface EventsStateProps {
  readonly list: PagedList<ClubEvent>;
  readonly period: EventPeriod;
}

function EventsState({ list, period }: EventsStateProps) {
  if (list.status === 'loading') {
    return <LoadingState />;
  }

  if (list.status === 'failed' && list.problem !== undefined) {
    return <ProblemState problem={list.problem} onRetry={list.retry} />;
  }

  return (
    <EmptyState message={t(period === 'upcoming' ? 'events.noneUpcoming' : 'events.nonePast')} />
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.xl,
  },
  header: {
    paddingBottom: spacing.lg,
  },
  separator: {
    height: spacing.md,
  },
});
