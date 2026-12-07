import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, spacing, typography } from '../theme/tokens';

interface TextButtonProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
}

export function TextButton({ label, onPress, disabled = false }: TextButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.button}
    >
      {({ pressed }) => (
        <Text style={[styles.label, pressed && styles.pressed, disabled && styles.disabled]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  label: {
    ...typography.label,
    color: colors.primary,
  },
  pressed: {
    color: colors.primaryPressed,
  },
  disabled: {
    color: colors.textMuted,
  },
});
