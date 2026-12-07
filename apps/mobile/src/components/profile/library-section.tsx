import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '../../i18n';
import { detailOf } from '../../library/library-item-details';
import { SHELVES, type LibraryItem, type Shelf } from '../../library/library-shelves';
import type { PageCursor } from '../../profile/paging';
import { profileMessageOf } from '../../profile/profile-problem-messages';
import { fill } from '../../profile/text-format';
import { usePagedList } from '../../profile/use-paged-list';
import { usePendingItems } from '../../profile/use-pending-items';
import { useAppServices } from '../../services/app-services-context';
import { spacing } from '../../theme/tokens';
import { FormMessage } from '../form-message';
import { OutlineButton } from '../outline-button';
import { BookRow } from './book-row';
import { PagedListView } from './paged-list-view';
import { SegmentedControl } from './segmented-control';

const SHELF_LABELS = {
  want_to_read: 'library.shelf.want_to_read',
  reading: 'library.shelf.reading',
  read: 'library.shelf.read',
} as const;

const EMPTY_MESSAGES = {
  want_to_read: 'library.empty.want_to_read',
  reading: 'library.empty.reading',
  read: 'library.empty.read',
} as const;

export function LibrarySection() {
  const [shelf, setShelf] = useState<Shelf>('want_to_read');

  return (
    <View style={styles.section}>
      <SegmentedControl
        label={t('library.shelves')}
        segments={SHELVES.map((key) => ({ key, label: t(SHELF_LABELS[key]) }))}
        selected={shelf}
        onSelect={setShelf}
      />
      <ShelfList key={shelf} shelf={shelf} />
    </View>
  );
}

function ShelfList({ shelf }: { readonly shelf: Shelf }) {
  const router = useRouter();
  const { library } = useAppServices();
  const [message, setMessage] = useState<string | undefined>(undefined);
  const loader = useCallback(
    (cursor: PageCursor | undefined) => library.shelf(shelf, cursor),
    [library, shelf],
  );
  const list = usePagedList(loader, (item) => item.workId);
  const pending = usePendingItems();

  const remove = (item: LibraryItem) =>
    pending.run(item.workId, async () => {
      setMessage(undefined);
      const outcome = await library.removeFromWantToRead(item.workId);
      if (!outcome.ok) {
        const key = profileMessageOf(outcome.problem);
        setMessage(key === undefined ? undefined : t(key));

        return;
      }

      await list.reload();
    });

  const openTree = (readingId: string | null) => {
    if (readingId === null) {
      return;
    }

    router.push({ pathname: '/forest/[readingId]', params: { readingId } });
  };

  return (
    <View style={styles.section}>
      {shelf === 'want_to_read' ? (
        <OutlineButton
          label={t('library.add')}
          onPress={() => {
            router.push('/library-add');
          }}
        />
      ) : null}
      <FormMessage message={message} />
      <PagedListView
        list={list}
        emptyMessage={t(EMPTY_MESSAGES[shelf])}
        failedMessage={t('library.loadFailed')}
        renderItem={(item) => (
          <BookRow
            key={item.workId}
            book={item.book}
            detail={detailOf(shelf, item)}
            {...(shelf === 'want_to_read'
              ? {
                  action: {
                    label: t('library.removeShort'),
                    accessibilityLabel: fill('library.remove', {
                      title: item.book?.title ?? t('profile.unknownBook'),
                    }),
                    disabled: pending.isPending(item.workId),
                    onPress: () => void remove(item),
                  },
                }
              : {
                  onPress: () => {
                    openTree(item.readingId);
                  },
                })}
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
