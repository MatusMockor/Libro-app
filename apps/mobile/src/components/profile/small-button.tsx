import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';

interface SmallButtonProps {
  readonly label: string;
  readonly accessibilityLabel?: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
  readonly tone?: 'primary' | 'outline';
}

export function SmallButton({
  label,
  accessibilityLabel,
  onPress,
  disabled = false,
  tone = 'outline',
}: SmallButtonProps) {
  const primary = tone === 'primary';

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        primary ? styles.primary : styles.outline,
        pressed && (primary ? styles.primaryPressed : styles.outlinePressed),
      ]}
    >
      <Text
        style={[
          styles.label,
          primary ? styles.primaryLabel : styles.outlineLabel,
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
    justifyContent: 'center',
    minHeight: sizes.minTouchTarget,
    minWidth: sizes.minTouchTarget,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  primary: {
    backgroundColor: colors.primary,
  },
  primaryPressed: {
    backgroundColor: colors.primaryPressed,
  },
  outline: {
    backgroundColor: colors.surface,
    borderColor: colors.lineStrong,
    borderWidth: sizes.hairline,
  },
  outlinePressed: {
    backgroundColor: colors.line,
  },
  label: {
    ...typography.label,
  },
  primaryLabel: {
    color: colors.onPrimary,
  },
  outlineLabel: {
    color: colors.text,
  },
  disabledLabel: {
    color: colors.textMuted,
  },
});
