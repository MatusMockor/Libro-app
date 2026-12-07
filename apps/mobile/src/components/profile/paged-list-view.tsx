import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { t } from '../../i18n';
import { profileMessageOf } from '../../profile/profile-problem-messages';
import type { PagedList } from '../../profile/use-paged-list';
import { colors, spacing } from '../../theme/tokens';
import { FormMessage } from '../form-message';
import { OutlineButton } from '../outline-button';
import { StateMessage } from './state-message';

interface PagedListViewProps<T> {
  readonly list: PagedList<T>;
  readonly emptyMessage: string;
  readonly failedMessage: string;
  readonly renderItem: (item: T) => ReactNode;
}

export function PagedListView<T>({
  list,
  emptyMessage,
  failedMessage,
  renderItem,
}: PagedListViewProps<T>) {
  if (list.status === 'loading') {
    return <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />;
  }

  if (list.status === 'failed') {
    return (
      <StateMessage
        message={failedMessage}
        actionLabel={t('profile.retry')}
        onAction={() => void list.reload()}
      />
    );
  }

  if (list.items.length === 0 && list.problem !== undefined) {
    return (
      <StateMessage
        message={failedMessage}
        actionLabel={t('profile.retry')}
        onAction={() => void retryOf(list)()}
      />
    );
  }

  if (list.items.length === 0 && !list.hasMore) {
    return <StateMessage message={emptyMessage} />;
  }

  return (
    <View style={styles.list}>
      {list.items.map(renderItem)}
      <PagedListFooter list={list} />
    </View>
  );
}

function PagedListFooter<T>({ list }: { readonly list: PagedList<T> }) {
  const problemKey = list.problem === undefined ? undefined : profileMessageOf(list.problem);
  const retry = retryOf(list);

  return (
    <>
      <FormMessage message={problemKey === undefined ? undefined : t(problemKey)} />
      {list.problem === undefined || list.loadingMore ? null : (
        <OutlineButton label={t('profile.retry')} onPress={() => void retry()} />
      )}
      {list.loadingMore ? (
        <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />
      ) : null}
      {list.hasMore && !list.loadingMore && list.problem === undefined ? (
        <OutlineButton label={t('profile.loadMore')} onPress={() => void list.loadMore()} />
      ) : null}
    </>
  );
}

function retryOf<T>(list: PagedList<T>): () => Promise<void> {
  return list.failure === 'more' ? list.loadMore : list.reload;
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.md,
  },
});
