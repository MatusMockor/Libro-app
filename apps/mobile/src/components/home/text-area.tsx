import { StyleSheet, Text, TextInput, View } from 'react-native';
import { codePointLength } from '../../home/format';
import { t } from '../../i18n';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';

interface TextAreaProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (value: string) => void;
  readonly maxLength: number;
  readonly placeholder?: string;
  readonly multiline?: boolean;
}

export function TextArea({
  label,
  value,
  onChangeText,
  maxLength,
  placeholder,
  multiline = true,
}: TextAreaProps) {
  const length = codePointLength(value);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        multiline={multiline}
        onChangeText={onChangeText}
        {...(placeholder === undefined ? {} : { placeholder })}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, multiline && styles.multiline]}
        textAlignVertical={multiline ? 'top' : 'center'}
        value={value}
      />
      <Text style={[styles.counter, length > maxLength && styles.over]}>
        {t('home.characterCount')
          .replace('{count}', length.toString())
          .replace('{max}', maxLength.toString())}
      </Text>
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
    paddingVertical: spacing.md,
    borderColor: colors.lineStrong,
    borderRadius: radii.md,
    borderWidth: sizes.hairline,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  multiline: {
    minHeight: sizes.inputHeight * 3,
  },
  counter: {
    ...typography.caption,
    alignSelf: 'flex-end',
    color: colors.textMuted,
  },
  over: {
    color: colors.error,
  },
});
