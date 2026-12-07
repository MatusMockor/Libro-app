import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityFilters } from '../../components/home/activity-filters';
import {
  ActivityItem,
  isKnownActivity,
  type ActivityContext,
} from '../../components/home/activity-item';
import { EventAnnouncementSection } from '../../components/home/event-announcement-section';
import { GrowingTreeSection } from '../../components/home/growing-tree-section';
import { LiveReadingSection } from '../../components/home/live-reading-section';
import { LoadMore } from '../../components/home/load-more';
import { Section } from '../../components/home/section';
import { SmallButton } from '../../components/home/small-button';
import { EmptyState, LoadingState, ProblemState } from '../../components/home/state-views';
import type { Activity, ActivityFilter, Post } from '../../feed/activity-feed';
import { usePagedList, type PagedList } from '../../home/use-paged-list';
import { useRemote } from '../../home/use-remote';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { colors, spacing, typography } from '../../theme/tokens';

const DEFAULT_FILTER: ActivityFilter = { tab: 'following', type: 'all' };

function activityKey(activity: Activity): string {
  return activity.id;
}

export default function HomeScreen() {
  const router = useRouter();
  const { home } = useAppServices();
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<ActivityFilter>(DEFAULT_FILTER);
  const loadPage = useCallback(
    (cursor: string | undefined) => home.activityFeed.page(filter, cursor),
    [home, filter],
  );
  const feed = usePagedList(loadPage, activityKey);
  const reader = useRemote(useCallback(() => home.currentReader.id(), [home]));
  const reactions = useRemote(useCallback(() => home.activityFeed.reactionOptions(), [home]));
  const { update, reload } = feed;

  const refresh = useCallback(async () => {
    setRefreshTrigger((trigger) => trigger + 1);
    await reload();
  }, [reload]);
  useRefreshOnReturn(refresh);

  const context: ActivityContext = {
    myUserId: reader.state.status === 'loaded' ? reader.state.value : undefined,
    reactionOptions: reactions.state.status === 'loaded' ? reactions.state.value : [],
    onPostChanged: (post: Post) => {
      update((activity) => (activity.post?.id === post.id ? { ...activity, post } : activity));
    },
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <FlatList
        contentContainerStyle={styles.content}
        data={feed.items.filter(isKnownActivity)}
        keyExtractor={activityKey}
        renderItem={({ item }) => <ActivityItem activity={item} context={context} />}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text accessibilityRole="header" style={styles.title}>
                {t('screens.home.title')}
              </Text>
              <SmallButton
                label={t('feed.newPost')}
                tone="primary"
                onPress={() => {
                  router.push('/new-post');
                }}
              />
            </View>
            <EventAnnouncementSection refreshTrigger={refreshTrigger} />
            <LiveReadingSection refreshTrigger={refreshTrigger} />
            <GrowingTreeSection refreshTrigger={refreshTrigger} />
            <Section title={t('feed.title')}>
              <ActivityFilters filter={filter} onChange={setFilter} />
            </Section>
          </View>
        }
        ListEmptyComponent={<FeedState feed={feed} />}
        ListFooterComponent={<LoadMore list={feed} label={t('feed.showOlder')} />}
        refreshControl={
          <RefreshControl
            colors={[colors.primary]}
            refreshing={refreshing}
            tintColor={colors.primary}
            onRefresh={() => {
              setRefreshing(true);
              void refresh().finally(() => {
                setRefreshing(false);
              });
            }}
          />
        }
      />
    </SafeAreaView>
  );
}

function useRefreshOnReturn(refresh: () => Promise<void>): void {
  const latest = useRef(refresh);
  const focusedBefore = useRef(false);

  useEffect(() => {
    latest.current = refresh;
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      if (!focusedBefore.current) {
        focusedBefore.current = true;
        return;
      }

      void latest.current();
    }, []),
  );
}

function FeedState({ feed }: { readonly feed: PagedList<Activity> }) {
  if (feed.status === 'loading') {
    return <LoadingState />;
  }

  if (feed.status === 'failed' && feed.problem !== undefined) {
    return <ProblemState problem={feed.problem} onRetry={feed.retry} />;
  }

  return <EmptyState message={t('feed.empty')} />;
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  content: {
    padding: spacing.xl,
  },
  header: {
    gap: spacing.xl,
    paddingBottom: spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
  separator: {
    height: spacing.md,
  },
});
