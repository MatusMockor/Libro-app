import { StyleSheet, View } from 'react-native';
import {
  ACTIVITY_TYPES,
  FEED_TABS,
  type ActivityFilter,
  type ActivityType,
  type FeedTab,
} from '../../feed/activity-feed';
import { t, type MessageKey } from '../../i18n';
import { spacing } from '../../theme/tokens';
import { ChipTabs } from './chip-tabs';

const TYPE_LABELS: Readonly<Record<ActivityType, MessageKey>> = {
  all: 'feed.type.all',
  announcements: 'feed.type.announcements',
  reading: 'feed.type.reading',
  posts: 'feed.type.posts',
};

const TAB_LABELS: Readonly<Record<FeedTab, MessageKey>> = {
  following: 'feed.tab.following',
  community: 'feed.tab.community',
};

const TYPE_OPTIONS = ACTIVITY_TYPES.map((value) => ({ value, label: t(TYPE_LABELS[value]) }));
const TAB_OPTIONS = FEED_TABS.map((value) => ({ value, label: t(TAB_LABELS[value]) }));

interface ActivityFiltersProps {
  readonly filter: ActivityFilter;
  readonly onChange: (filter: ActivityFilter) => void;
}

export function ActivityFilters({ filter, onChange }: ActivityFiltersProps) {
  return (
    <View style={styles.filters}>
      <ChipTabs
        options={TYPE_OPTIONS}
        selected={filter.type}
        onSelect={(type) => {
          onChange({ ...filter, type });
        }}
      />
      {filter.type === 'posts' || filter.type === 'all' ? (
        <ChipTabs
          options={TAB_OPTIONS}
          selected={filter.tab}
          onSelect={(tab) => {
            onChange({ ...filter, tab });
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  filters: {
    gap: spacing.sm,
  },
});
