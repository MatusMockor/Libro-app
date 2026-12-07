import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { t } from '../../i18n';
import type { TreeEntry } from '../../profile/forest';
import type { PageCursor } from '../../profile/paging';
import type { TreeOwner } from '../../profile/profile-services';
import { usePagedList } from '../../profile/use-paged-list';
import { useAppServices } from '../../services/app-services-context';
import { PagedListView } from './paged-list-view';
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
  const list = usePagedList(loader);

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

  return (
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
  );
}
