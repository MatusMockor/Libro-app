import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';

type ProfileTextInputProps = Pick<TextInputProps, 'autoCapitalize' | 'multiline' | 'maxLength'>;

interface ProfileTextFieldProps extends ProfileTextInputProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (value: string) => void;
  readonly error?: string | undefined;
  readonly hint?: string | undefined;
}

export function ProfileTextField({
  label,
  value,
  onChangeText,
  error,
  hint,
  autoCapitalize = 'sentences',
  multiline = false,
  maxLength,
}: ProfileTextFieldProps) {
  const note = error ?? hint;

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          multiline && styles.multiline,
          error !== undefined && styles.invalidInput,
        ]}
        textAlignVertical={multiline ? 'top' : 'center'}
        value={value}
        {...(maxLength === undefined ? {} : { maxLength })}
      />
      {note === undefined ? null : (
        <Text style={[styles.note, error !== undefined && styles.error]}>{note}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: colors.textSecondary,
  },
  input: {
    ...typography.body,
    minHeight: sizes.inputHeight,
    paddingHorizontal: spacing.lg,
    borderColor: colors.lineStrong,
    borderRadius: radii.md,
    borderWidth: sizes.hairline,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  multiline: {
    minHeight: sizes.profileMultilineHeight,
    paddingVertical: spacing.md,
  },
  invalidInput: {
    borderColor: colors.error,
  },
  note: {
    ...typography.caption,
    color: colors.textMuted,
  },
  error: {
    color: colors.error,
  },
});
