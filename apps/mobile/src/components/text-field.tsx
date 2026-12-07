import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { t } from '../i18n';
import { colors, radii, sizes, spacing, typography } from '../theme/tokens';

type TextFieldInputProps = Pick<
  TextInputProps,
  | 'autoComplete'
  | 'editable'
  | 'keyboardType'
  | 'secureTextEntry'
  | 'textContentType'
  | 'onSubmitEditing'
>;

interface TextFieldProps extends TextFieldInputProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (value: string) => void;
  readonly error?: string | undefined;
  readonly hint?: string | undefined;
}

export function TextField({ label, value, onChangeText, error, hint, ...input }: TextFieldProps) {
  const note = error ?? hint;

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={
          error === undefined ? label : t('common.fieldWithError', { label, error })
        }
        autoCapitalize="none"
        autoCorrect={false}
        onChangeText={onChangeText}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, error !== undefined && styles.invalidInput]}
        value={value}
        {...input}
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
