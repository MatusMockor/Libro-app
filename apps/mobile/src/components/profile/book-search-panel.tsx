import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { BookCandidatesSection, type LocalResults } from '../books/book-candidates-section';
import { t } from '../../i18n';
import type { PageCursor } from '../../data/paging';
import type { BookSummary } from '../../profile/profile-types';
import { BOOK_QUERY_MAX_LENGTH } from '../../profile/search-query';
import { fill } from '../../data/format';
import { useCurrentQuery } from '../../profile/use-current-query';
import { usePagedList } from '../../data/use-paged-list';
import { useAppServices } from '../../services/app-services-context';
import { colors, spacing } from '../../theme/tokens';
import { BookRow } from './book-row';
import { PagedListView } from './paged-list-view';
import { SearchField } from './search-field';
import { StateMessage } from './state-message';

interface BookSearchPanelProps {
  readonly actionLabel: string;
  readonly actionAccessibilityKey: 'profile.edit.addBookTitle' | 'library.addBook';
  readonly isPicked: (book: BookSummary) => boolean;
  readonly isPending?: (book: BookSummary) => boolean;
  readonly pickedLabel: string;
  readonly disabled?: boolean;
  readonly onPick: (book: BookSummary) => void;
}

export function BookSearchPanel(props: BookSearchPanelProps) {
  const [input, setInput] = useState('');
  const current = useCurrentQuery(input);

  return (
    <View style={styles.panel}>
      <SearchField
        label={t('profile.bookSearch.field')}
        value={input}
        onChangeText={setInput}
        maxLength={BOOK_QUERY_MAX_LENGTH}
      />
      {current.status === 'idle' ? <StateMessage message={t('profile.bookSearch.hint')} /> : null}
      {current.status === 'typing' ? (
        <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />
      ) : null}
      {current.status === 'ready' ? (
        <BookResults key={current.query} query={current.query} {...props} />
      ) : null}
    </View>
  );
}

function BookResults({
  query,
  actionLabel,
  actionAccessibilityKey,
  isPicked,
  isPending = () => false,
  pickedLabel,
  disabled = false,
  onPick,
}: BookSearchPanelProps & { readonly query: string }) {
  const { profile } = useAppServices();
  const loader = useCallback(
    (cursor: PageCursor | undefined) => profile.books.search(query, cursor),
    [profile, query],
  );
  const list = usePagedList(loader, (book) => book.id);
  const [adopting, setAdopting] = useState(false);
  const local: LocalResults | undefined =
    list.status === 'loaded' && list.problem === undefined
      ? { count: list.items.length, complete: !list.hasMore }
      : undefined;

  return (
    <View style={styles.panel}>
      <PagedListView
        list={list}
        emptyMessage={t('profile.bookSearch.empty')}
        failedMessage={t('profile.bookSearch.failed')}
        renderItem={(book) => {
          const picked = isPicked(book);

          return (
            <BookRow
              key={book.id}
              book={book}
              action={{
                label: picked ? pickedLabel : actionLabel,
                accessibilityLabel: fill(actionAccessibilityKey, { title: book.title }),
                disabled: disabled || adopting || picked || isPending(book),
                onPress: () => {
                  onPick(book);
                },
              }}
            />
          );
        }}
      />
      <BookCandidatesSection
        query={query}
        local={local}
        actionLabel={actionLabel}
        pickedLabel={pickedLabel}
        accessibilityLabelOf={(title) => fill(actionAccessibilityKey, { title })}
        disabled={disabled}
        isPicked={isPicked}
        isPending={isPending}
        onPick={onPick}
        onAdoptingChange={setAdopting}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: spacing.md,
  },
});
