import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';

export interface ChipOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

interface ChipTabsProps<T extends string> {
  readonly options: readonly ChipOption<T>[];
  readonly selected: T;
  readonly onSelect: (value: T) => void;
}

export function ChipTabs<T extends string>({ options, selected, onSelect }: ChipTabsProps<T>) {
  return (
    <ScrollView
      horizontal
      accessibilityRole="tablist"
      contentContainerStyle={styles.row}
      showsHorizontalScrollIndicator={false}
    >
      {options.map((option) => {
        const active = option.value === selected;

        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            aria-selected={active}
            onPress={() => {
              onSelect(option.value);
            }}
            style={({ pressed }) => [
              styles.chip,
              active && styles.active,
              pressed && !active && styles.pressed,
            ]}
          >
            <Text style={[styles.label, active && styles.activeLabel]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.sm,
  },
  chip: {
    justifyContent: 'center',
    minHeight: sizes.minTouchTarget,
    borderColor: colors.lineStrong,
    borderRadius: radii.full,
    borderWidth: sizes.hairline,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surface,
  },
  active: {
    backgroundColor: colors.text,
    borderColor: colors.text,
  },
  pressed: {
    backgroundColor: colors.line,
  },
  label: {
    ...typography.label,
    color: colors.textSecondary,
  },
  activeLabel: {
    color: colors.paper,
  },
});
