import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { PagedList } from '../../data/use-paged-list';
import { t } from '../../i18n';
import { colors, spacing } from '../../theme/tokens';
import { InlineProblem } from './state-views';
import { SmallButton } from './small-button';

interface LoadMoreProps {
  readonly list: Pick<
    PagedList<unknown>,
    'status' | 'items' | 'problem' | 'failure' | 'hasMore' | 'loadingMore' | 'loadMore' | 'reload'
  >;
  readonly label?: string;
}

export function LoadMore({ list, label = t('home.showMore') }: LoadMoreProps) {
  if (list.status !== 'loaded') {
    return null;
  }

  if (list.problem !== undefined && list.items.length > 0 && !list.loadingMore) {
    const retry = list.failure === 'more' ? list.loadMore : list.reload;

    return (
      <View style={styles.footer}>
        <InlineProblem problem={list.problem} />
        <SmallButton label={t('home.retry')} onPress={() => void retry()} />
      </View>
    );
  }

  if (!list.hasMore) {
    return null;
  }

  return (
    <View style={styles.footer}>
      {list.loadingMore ? (
        <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />
      ) : (
        <SmallButton label={label} onPress={() => void list.loadMore()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
});
