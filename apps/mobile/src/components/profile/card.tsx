import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, sizes, spacing } from '../../theme/tokens';

interface CardProps {
  readonly children: ReactNode;
  readonly onPress?: () => void;
  readonly accessibilityLabel?: string;
}

export function Card({ children, onPress, accessibilityLabel }: CardProps) {
  if (onPress === undefined) {
    return <View style={styles.card}>{children}</View>;
  }

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: sizes.hairline,
    gap: spacing.xs,
    padding: spacing.lg,
  },
  pressed: {
    backgroundColor: colors.line,
  },
});
