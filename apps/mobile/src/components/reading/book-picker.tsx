import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { t } from '../../i18n';
import { MAX_QUERY_LENGTH, MIN_QUERY_LENGTH } from '../../reading/reading-rules';
import { readingProblemText } from '../../reading/reading-problems';
import type { BookSummary } from '../../reading/reading-types';
import { useBookPicker } from '../../reading/use-book-picker';
import type { BookList } from '../../reading/use-paged-books';
import { colors, spacing } from '../../theme/tokens';
import { BookCandidatesSection, type LocalResults } from '../books/book-candidates-section';
import { FormMessage } from '../form-message';
import { OutlineButton } from '../outline-button';
import { PrimaryButton } from '../primary-button';
import { TextButton } from '../text-button';
import { TextField } from '../text-field';
import { BookRow } from './book-row';
import { MutedText } from './muted-text';
import { SectionTitle } from './section-title';

interface BookPickerProps {
  readonly disabled: boolean;
  readonly onPick: (book: BookSummary) => void;
}

export function BookPicker({ disabled, onPick }: BookPickerProps) {
  const picker = useBookPicker();
  const [query, setQuery] = useState('');
  const [queryProblem, setQueryProblem] = useState<string | undefined>(undefined);
  const [searched, setSearched] = useState<string | undefined>(undefined);
  const [adopting, setAdopting] = useState(false);

  const search = () => {
    const trimmed = query.trim();
    const length = Array.from(trimmed).length;
    if (length < MIN_QUERY_LENGTH) {
      setQueryProblem(t('reading.picker.queryTooShort'));

      return;
    }

    if (length > MAX_QUERY_LENGTH) {
      setQueryProblem(t('reading.picker.queryTooLong'));

      return;
    }

    setQueryProblem(undefined);
    setSearched(trimmed);
    void picker.search(trimmed);
  };

  return (
    <View style={styles.picker}>
      <TextField
        label={t('reading.picker.search')}
        value={query}
        onChangeText={setQuery}
        hint={t('reading.picker.searchHint')}
        error={queryProblem}
        onSubmitEditing={search}
      />
      <PrimaryButton label={t('reading.picker.searchSubmit')} onPress={search} />
      {picker.results === undefined ? null : (
        <View style={styles.section}>
          <SectionTitle label={t('reading.picker.results')} />
          <Books
            list={picker.results}
            empty={t('reading.picker.noResults')}
            disabled={disabled || adopting}
            onPick={onPick}
            onMore={() => void picker.loadMoreResults()}
          />
          {searched === undefined ? null : (
            <BookCandidatesSection
              key={searched}
              query={searched}
              local={localResultsOf(picker.results)}
              disabled={disabled}
              onPick={onPick}
              onAdoptingChange={setAdopting}
            />
          )}
        </View>
      )}
      <View style={styles.section}>
        <SectionTitle label={t('reading.picker.shelf')} />
        <Books
          list={picker.shelf}
          empty={t('reading.picker.shelfEmpty')}
          disabled={disabled || adopting}
          onPick={onPick}
          onMore={() => void picker.loadMoreShelf()}
          onRetry={picker.retryShelf}
        />
      </View>
    </View>
  );
}

function localResultsOf(list: BookList): LocalResults | undefined {
  if (list.status !== 'ready' || list.moreProblem !== undefined) {
    return undefined;
  }

  return { count: list.items.length, complete: list.nextOffset === null };
}

interface BooksProps {
  readonly list: BookList;
  readonly empty: string;
  readonly disabled: boolean;
  readonly onPick: (book: BookSummary) => void;
  readonly onMore?: () => void;
  readonly onRetry?: () => void;
}

function Books({ list, empty, disabled, onPick, onMore, onRetry }: BooksProps) {
  if (list.status === 'loading') {
    return <ActivityIndicator accessibilityLabel={t('common.loading')} color={colors.primary} />;
  }

  if (list.status === 'failed') {
    return (
      <View style={styles.section}>
        <FormMessage message={readingProblemText(list.problem)} />
        {onRetry === undefined ? null : (
          <TextButton label={t('reading.common.retry')} onPress={onRetry} />
        )}
      </View>
    );
  }

  if (list.items.length === 0 && list.nextOffset === null) {
    return <MutedText text={empty} />;
  }

  return (
    <View style={styles.list}>
      {list.items.map((book) => (
        <BookRow key={book.id} book={book} disabled={disabled} onPress={onPick} />
      ))}
      {list.moreProblem === undefined ? null : (
        <FormMessage message={readingProblemText(list.moreProblem)} />
      )}
      {list.nextOffset === null || onMore === undefined ? null : (
        <OutlineButton
          label={t('reading.picker.more')}
          disabled={list.loadingMore}
          onPress={onMore}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  picker: {
    gap: spacing.lg,
  },
  section: {
    gap: spacing.md,
  },
  list: {
    gap: spacing.sm,
  },
});
