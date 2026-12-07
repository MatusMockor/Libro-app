import { StyleSheet, TextInput } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';

interface SearchFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (value: string) => void;
}

export function SearchField({ label, value, onChangeText }: SearchFieldProps) {
  return (
    <TextInput
      accessibilityLabel={label}
      autoCapitalize="none"
      autoCorrect={false}
      clearButtonMode="while-editing"
      onChangeText={onChangeText}
      placeholder={label}
      placeholderTextColor={colors.textMuted}
      returnKeyType="search"
      style={styles.input}
      value={value}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    ...typography.body,
    minHeight: sizes.inputHeight,
    paddingHorizontal: spacing.lg,
    borderColor: colors.lineStrong,
    borderRadius: radii.full,
    borderWidth: sizes.hairline,
    backgroundColor: colors.surface,
    color: colors.text,
  },
});
