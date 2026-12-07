import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { PagedList } from '../../home/use-paged-list';
import { t } from '../../i18n';
import { colors, spacing } from '../../theme/tokens';
import { InlineProblem } from './state-views';
import { SmallButton } from './small-button';

interface LoadMoreProps {
  readonly list: Pick<PagedList<unknown>, 'hasMore' | 'loadingMore' | 'moreProblem' | 'loadMore'>;
  readonly label?: string;
}

export function LoadMore({ list, label = t('home.showMore') }: LoadMoreProps) {
  if (!list.hasMore) {
    return null;
  }

  return (
    <View style={styles.footer}>
      <InlineProblem problem={list.moreProblem} />
      {list.loadingMore ? (
        <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />
      ) : (
        <SmallButton label={label} onPress={list.loadMore} />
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
