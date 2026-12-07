import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../../theme/tokens';

interface SectionAction {
  readonly label: string;
  readonly onPress: () => void;
}

interface SectionProps {
  readonly title: string;
  readonly action?: SectionAction;
  readonly children: ReactNode;
}

export function Section({ title, action, children }: SectionProps) {
  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {action === undefined ? null : (
          <Pressable accessibilityRole="button" onPress={action.onPress} hitSlop={spacing.sm}>
            <Text style={styles.action}>{action.label}</Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  title: {
    ...typography.heading,
    color: colors.text,
  },
  action: {
    ...typography.label,
    color: colors.primary,
  },
});
