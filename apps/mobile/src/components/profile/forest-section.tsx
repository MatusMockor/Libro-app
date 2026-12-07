import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { t } from '../../i18n';
import type { TreeEntry } from '../../profile/profile-types';
import type { PageCursor } from '../../profile/paging';
import type { TreeOwner } from '../../profile/profile-services';
import { usePagedList } from '../../profile/use-paged-list';
import { useAppServices } from '../../services/app-services-context';
import { StyleSheet, View } from 'react-native';
import { spacing } from '../../theme/tokens';
import { PagedListView } from './paged-list-view';
import { StateMessage } from './state-message';
import { TreeCard } from './tree-card';

export function ForestSection({ owner }: { readonly owner: TreeOwner }) {
  const router = useRouter();
  const { profile } = useAppServices();
  const ownerKey = owner.kind === 'me' ? undefined : owner.userId;
  const loader = useCallback(
    (cursor: PageCursor | undefined) =>
      profile.forests.forest(
        ownerKey === undefined ? { kind: 'me' } : { kind: 'user', userId: ownerKey },
        cursor,
      ),
    [profile, ownerKey],
  );
  const list = usePagedList(loader, (entry) => entry.tree.readingId);

  const open = (entry: TreeEntry) => {
    const readingId = entry.tree.readingId;
    if (ownerKey === undefined) {
      router.push({ pathname: '/forest/[readingId]', params: { readingId } });

      return;
    }

    router.push({
      pathname: '/people/[userId]/trees/[readingId]',
      params: { userId: ownerKey, readingId },
    });
  };

  const booksUnavailable = list.items.some((entry) => entry.book.kind === 'unavailable');

  return (
    <View style={styles.section}>
      {booksUnavailable ? (
        <StateMessage
          message={t('profile.tree.bookUnavailable')}
          actionLabel={t('profile.retry')}
          onAction={() => void list.refresh()}
        />
      ) : null}
      <PagedListView
        list={list}
        emptyMessage={t(
          ownerKey === undefined ? 'profile.forest.emptyOwn' : 'profile.forest.emptyOther',
        )}
        failedMessage={t('profile.forest.loadFailed')}
        renderItem={(entry) => (
          <TreeCard
            key={entry.tree.readingId}
            entry={entry}
            onPress={() => {
              open(entry);
            }}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
});
