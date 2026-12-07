import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BOOK_QUERY_MAX_LENGTH, BOOK_QUERY_MIN_LENGTH, type BookChoice } from '../../feed/posts';
import { bookAuthors, joinList, normalizedText, textLength } from '../../data/format';
import { usePagedList } from '../../data/use-paged-list';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { colors, spacing, typography } from '../../theme/tokens';
import { TextField } from '../text-field';
import { Card } from './card';
import { LoadMore } from './load-more';
import { SmallButton } from './small-button';
import { InlineProblem, LoadingState } from './state-views';

interface BookPickerProps {
  readonly selected: BookChoice | undefined;
  readonly onSelect: (book: BookChoice | undefined) => void;
}

interface SubmittedSearch {
  readonly query: string;
  readonly attempt: number;
}

export function BookPicker({ selected, onSelect }: BookPickerProps) {
  if (selected !== undefined) {
    return (
      <View style={styles.box}>
        <Text style={styles.label}>{t('feed.postBook')}</Text>
        <Card>
          <BookLine book={selected} />
          <SmallButton
            label={t('feed.removeBook')}
            onPress={() => {
              onSelect(undefined);
            }}
          />
        </Card>
      </View>
    );
  }

  return <BookSearch onSelect={onSelect} />;
}

function BookSearch({ onSelect }: { readonly onSelect: (book: BookChoice) => void }) {
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState<SubmittedSearch | undefined>(undefined);
  const length = textLength(query);
  const searchable = length >= BOOK_QUERY_MIN_LENGTH && length <= BOOK_QUERY_MAX_LENGTH;

  const search = () => {
    if (!searchable) {
      return;
    }

    setSubmitted((current) => ({
      query: normalizedText(query),
      attempt: (current?.attempt ?? 0) + 1,
    }));
  };

  return (
    <View style={styles.box}>
      <TextField
        label={t('feed.bookSearch')}
        value={query}
        onChangeText={(value) => {
          setQuery(value);
          setSubmitted(undefined);
        }}
        onSubmitEditing={search}
      />
      <SmallButton label={t('feed.bookSearchSubmit')} disabled={!searchable} onPress={search} />
      {submitted === undefined ? null : (
        <BookResults key={submitted.attempt} query={submitted.query} onSelect={onSelect} />
      )}
    </View>
  );
}

function bookKey(book: BookChoice): string {
  return book.id;
}

interface BookResultsProps {
  readonly query: string;
  readonly onSelect: (book: BookChoice) => void;
}

function BookResults({ query, onSelect }: BookResultsProps) {
  const { home } = useAppServices();
  const load = useCallback(
    (offset: number | undefined) => home.posts.searchBooks(query, offset),
    [home, query],
  );
  const results = usePagedList(load, bookKey);

  if (results.status === 'loading') {
    return <LoadingState />;
  }

  if (results.status === 'failed') {
    return <InlineProblem problem={results.problem} />;
  }

  return (
    <View style={styles.box}>
      {results.items.length === 0 && !results.hasMore ? (
        <Text style={styles.empty}>{t('feed.bookSearchEmpty')}</Text>
      ) : null}
      {results.items.map((book) => {
        const authors = bookAuthors(book);

        return (
          <Card
            key={book.id}
            accessibilityLabel={
              authors === undefined ? book.title : joinList([book.title, authors])
            }
            onPress={() => {
              onSelect(book);
            }}
          >
            <BookLine book={book} />
          </Card>
        );
      })}
      <LoadMore list={results} label={t('feed.bookSearchMore')} />
    </View>
  );
}

function BookLine({ book }: { readonly book: BookChoice }) {
  const authors = bookAuthors(book);

  return (
    <View>
      <Text style={styles.title}>{book.title}</Text>
      {authors === undefined ? null : <Text style={styles.authors}>{authors}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: spacing.sm,
  },
  label: {
    ...typography.label,
    color: colors.textSecondary,
  },
  title: {
    ...typography.label,
    color: colors.text,
  },
  authors: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  empty: {
    ...typography.body,
    color: colors.textMuted,
  },
});
