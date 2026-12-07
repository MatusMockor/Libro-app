import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';

type SmallButtonTone = 'primary' | 'outline';

interface SmallButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly tone?: SmallButtonTone;
  readonly selected?: boolean;
  readonly disabled?: boolean;
  readonly accessibilityLabel?: string;
}

export function SmallButton({
  label,
  onPress,
  tone = 'outline',
  selected = false,
  disabled = false,
  accessibilityLabel,
}: SmallButtonProps) {
  const filled = tone === 'primary' || selected;

  return (
    <Pressable
      accessibilityRole="button"
      {...(accessibilityLabel === undefined ? {} : { accessibilityLabel })}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        filled ? styles.filled : styles.outline,
        pressed && (filled ? styles.filledPressed : styles.outlinePressed),
        disabled && styles.disabled,
      ]}
    >
      <Text
        style={[
          styles.label,
          filled ? styles.filledLabel : styles.outlineLabel,
          disabled && styles.disabledLabel,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    justifyContent: 'center',
    minHeight: sizes.minTouchTarget,
    borderRadius: radii.full,
    borderWidth: sizes.hairline,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  filled: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  outline: {
    backgroundColor: colors.surface,
    borderColor: colors.lineStrong,
  },
  filledPressed: {
    backgroundColor: colors.primaryPressed,
  },
  outlinePressed: {
    backgroundColor: colors.line,
  },
  disabled: {
    backgroundColor: colors.line,
    borderColor: colors.line,
  },
  label: {
    ...typography.label,
  },
  filledLabel: {
    color: colors.onPrimary,
  },
  outlineLabel: {
    color: colors.text,
  },
  disabledLabel: {
    color: colors.textMuted,
  },
});
