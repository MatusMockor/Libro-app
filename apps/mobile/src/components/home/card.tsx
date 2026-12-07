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
      accessibilityRole="button"
      {...(accessibilityLabel === undefined ? {} : { accessibilityLabel })}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: sizes.hairline,
    backgroundColor: colors.surface,
  },
  pressed: {
    backgroundColor: colors.line,
  },
});
