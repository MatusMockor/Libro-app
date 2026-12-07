import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';
import type { Segment } from './segmented-control';

interface ChoiceListProps<K extends string> {
  readonly label: string;
  readonly choices: readonly Segment<K>[];
  readonly selected: K | undefined;
  readonly onSelect: (key: K) => void;
}

export function ChoiceList<K extends string>({
  label,
  choices,
  selected,
  onSelect,
}: ChoiceListProps<K>) {
  return (
    <View accessibilityLabel={label} accessibilityRole="radiogroup" style={styles.list}>
      {choices.map((choice) => {
        const active = choice.key === selected;

        return (
          <Pressable
            key={choice.key}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => {
              onSelect(choice.key);
            }}
            style={[styles.choice, active && styles.active]}
          >
            <View style={[styles.dot, active && styles.activeDot]} />
            <Text style={styles.label}>{choice.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: sizes.hairline,
    padding: spacing.md,
  },
  active: {
    borderColor: colors.primary,
  },
  dot: {
    width: spacing.lg,
    height: spacing.lg,
    borderColor: colors.lineStrong,
    borderRadius: radii.full,
    borderWidth: sizes.hairline,
  },
  activeDot: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  label: {
    ...typography.body,
    color: colors.text,
  },
});
