import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { t } from '../../i18n';
import type { BookSummary } from '../../profile/profile-types';
import { BOOK_QUERY_MAX_LENGTH } from '../../profile/search-query';
import { fill } from '../../profile/text-format';
import { useBookSearch } from '../../profile/use-book-search';
import { colors, spacing } from '../../theme/tokens';
import { BookRow } from './book-row';
import { SearchField } from './search-field';
import { StateMessage } from './state-message';

interface BookSearchPanelProps {
  readonly actionLabel: string;
  readonly actionAccessibilityKey: 'profile.edit.addBookTitle' | 'library.addBook';
  readonly isPicked: (book: BookSummary) => boolean;
  readonly pickedLabel: string;
  readonly onPick: (book: BookSummary) => void;
}

export function BookSearchPanel({
  actionLabel,
  actionAccessibilityKey,
  isPicked,
  pickedLabel,
  onPick,
}: BookSearchPanelProps) {
  const [query, setQuery] = useState('');
  const search = useBookSearch(query);

  return (
    <View style={styles.panel}>
      <SearchField
        label={t('profile.bookSearch.field')}
        value={query}
        onChangeText={setQuery}
        maxLength={BOOK_QUERY_MAX_LENGTH}
      />
      {search.status === 'idle' ? <StateMessage message={t('profile.bookSearch.hint')} /> : null}
      {search.status === 'searching' ? (
        <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />
      ) : null}
      {search.status === 'failed' ? (
        <StateMessage message={t('profile.bookSearch.failed')} />
      ) : null}
      {search.status === 'found' && search.books.length === 0 ? (
        <StateMessage message={t('profile.bookSearch.empty')} />
      ) : null}
      {search.status === 'found'
        ? search.books.map((book) => {
            const picked = isPicked(book);

            return (
              <BookRow
                key={book.id}
                book={book}
                action={{
                  label: picked ? pickedLabel : actionLabel,
                  accessibilityLabel: fill(actionAccessibilityKey, { title: book.title }),
                  disabled: picked,
                  onPress: () => {
                    onPick(book);
                  },
                }}
              />
            );
          })
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: spacing.md,
  },
});
