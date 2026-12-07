import { Pressable, StyleSheet, Text } from 'react-native';
import type { BookSummary } from '../../reading/reading-types';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';
import { authorsOf } from './book-text';

interface BookRowProps {
  readonly book: BookSummary;
  readonly disabled: boolean;
  readonly onPress: (book: BookSummary) => void;
}

export function BookRow({ book, disabled, onPress }: BookRowProps) {
  const authors = authorsOf(book);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={authors === '' ? book.title : `${book.title}, ${authors}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        onPress(book);
      }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Text style={styles.title}>{book.title}</Text>
      {authors === '' ? null : <Text style={styles.authors}>{authors}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.xxs,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: sizes.hairline,
    backgroundColor: colors.surface,
    padding: spacing.lg,
  },
  pressed: {
    backgroundColor: colors.line,
  },
  title: {
    ...typography.heading,
    color: colors.text,
  },
  authors: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
