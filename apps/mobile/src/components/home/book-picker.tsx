import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../api';
import { BOOK_QUERY_MAX_LENGTH, BOOK_QUERY_MIN_LENGTH, type BookChoice } from '../../feed/posts';
import { bookAuthors } from '../../home/format';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';
import { colors, spacing, typography } from '../../theme/tokens';
import { TextField } from '../text-field';
import { Card } from './card';
import { SmallButton } from './small-button';
import { InlineProblem } from './state-views';

interface BookPickerProps {
  readonly selected: BookChoice | undefined;
  readonly onSelect: (book: BookChoice | undefined) => void;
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
  const { home } = useAppServices();
  const submission = useSubmission();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<readonly BookChoice[] | undefined>(undefined);
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);
  const length = query.trim().length;
  const searchable = length >= BOOK_QUERY_MIN_LENGTH && length <= BOOK_QUERY_MAX_LENGTH;

  const search = () =>
    void submission.run(async () => {
      if (!searchable) {
        return;
      }

      setProblem(undefined);
      const outcome = await home.posts.searchBooks(query);
      if (!outcome.ok) {
        setProblem(outcome.problem);
        return;
      }

      setResults(outcome.value);
    });

  return (
    <View style={styles.box}>
      <TextField
        label={t('feed.bookSearch')}
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={search}
      />
      <SmallButton
        label={t('feed.bookSearchSubmit')}
        disabled={!searchable || submission.busy}
        onPress={search}
      />
      <InlineProblem problem={problem} />
      {results?.length === 0 ? <Text style={styles.empty}>{t('feed.bookSearchEmpty')}</Text> : null}
      {results?.map((book) => (
        <Card
          key={book.id}
          accessibilityLabel={book.title}
          onPress={() => {
            onSelect(book);
          }}
        >
          <BookLine book={book} />
        </Card>
      ))}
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
