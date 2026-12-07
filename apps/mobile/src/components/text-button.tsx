import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, spacing, typography } from '../theme/tokens';

interface TextButtonProps {
  readonly label: string;
  readonly onPress: () => void;
}

export function TextButton({ label, onPress }: TextButtonProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.button}>
      {({ pressed }) => <Text style={[styles.label, pressed && styles.pressed]}>{label}</Text>}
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
});
