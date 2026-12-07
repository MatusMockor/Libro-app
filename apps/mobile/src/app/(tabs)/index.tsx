import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityFilters } from '../../components/home/activity-filters';
import {
  ActivityItem,
  finishedReadingIdsOf,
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
import type { Activity, ActivityFilter, ReactionOption } from '../../feed/activity-feed';
import { useRefreshGroup, useRefreshMember } from '../../home/refresh-group';
import { useCongratulations } from '../../home/use-congratulations';
import { usePagedList, type PagedList } from '../../home/use-paged-list';
import { usePostResponses } from '../../home/use-post-responses';
import { usePullToRefresh } from '../../home/use-pull-to-refresh';
import { useRefreshOnReturn } from '../../home/use-refresh-on-return';
import { useRemote, type Remote } from '../../home/use-remote';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { colors, spacing, typography } from '../../theme/tokens';

const DEFAULT_FILTER: ActivityFilter = { tab: 'following', type: 'all' };
const NO_REACTIONS: readonly ReactionOption[] = [];

function activityKey(activity: Activity): string {
  return activity.id;
}

export default function HomeScreen() {
  const router = useRouter();
  const { home } = useAppServices();
  const refreshGroup = useRefreshGroup();
  const [filter, setFilter] = useState<ActivityFilter>(DEFAULT_FILTER);
  const loadPage = useCallback(
    (cursor: string | undefined) => home.activityFeed.page(filter, cursor),
    [home, filter],
  );
  const feed = usePagedList(loadPage, activityKey);
  const reader = useRemote(useCallback(() => home.currentReader.id(), [home]));
  const reactions = useRemote(useCallback(() => home.activityFeed.reactionOptions(), [home]));
  const reloadFeed = feed.reload;
  useRefreshMember(refreshGroup, reloadFeed);
  useRefreshMember(refreshGroup, reader.reload);
  useRefreshMember(refreshGroup, reactions.reload);
  useRefreshOnReturn(refreshGroup.refreshAll);
  const pull = usePullToRefresh(refreshGroup.refreshAll);
  const reactionOptions =
    reactions.state.status === 'loaded' ? reactions.state.value : NO_REACTIONS;
  const reloadFeedLater = useCallback(() => {
    void reloadFeed();
  }, [reloadFeed]);
  const posts = usePostResponses({
    responses: home.postResponses,
    posts: home.posts,
    reactionOptions,
    onRemoved: reloadFeedLater,
  });
  const congratulations = useCongratulations(home.encouragements);

  const context: ActivityContext = {
    myUserId: reader.state.status === 'loaded' ? reader.state.value : undefined,
    reactionOptions,
    posts,
    congratulations,
    finishedReadingIds: finishedReadingIdsOf(feed.items),
    onPhotoFailed: reloadFeedLater,
  };
  const visible = feed.items.filter(
    (activity) =>
      isKnownActivity(activity) && (activity.post === null || !posts.isRemoved(activity.post.id)),
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <FlatList
        contentContainerStyle={styles.content}
        data={visible}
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
            <LookupProblem lookups={[reader, reactions]} />
            <EventAnnouncementSection refreshGroup={refreshGroup} />
            <LiveReadingSection refreshGroup={refreshGroup} />
            <GrowingTreeSection refreshGroup={refreshGroup} />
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
            refreshing={pull.refreshing}
            tintColor={colors.primary}
            onRefresh={pull.onRefresh}
          />
        }
      />
    </SafeAreaView>
  );
}

function LookupProblem({ lookups }: { readonly lookups: readonly Remote<unknown>[] }) {
  const failed = lookups.filter((lookup) => lookup.state.status === 'failed');
  if (failed.length === 0) {
    return null;
  }

  return (
    <View style={styles.lookup}>
      <Text role="alert" style={styles.lookupText}>
        {t('home.lookupFailed')}
      </Text>
      <SmallButton
        label={t('home.retry')}
        onPress={() => {
          failed.forEach((lookup) => {
            lookup.retry();
          });
        }}
      />
    </View>
  );
}

function FeedState({ feed }: { readonly feed: PagedList<Activity> }) {
  if (feed.status === 'loading') {
    return <LoadingState />;
  }

  if (feed.status === 'failed' && feed.problem !== undefined) {
    return <ProblemState problem={feed.problem} onRetry={feed.retry} />;
  }

  if (feed.hasMore) {
    return null;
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
  lookup: {
    gap: spacing.sm,
  },
  lookupText: {
    ...typography.body,
    color: colors.error,
  },
  separator: {
    height: spacing.md,
  },
});
