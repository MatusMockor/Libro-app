import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';

interface Choice<T extends string> {
  readonly value: T;
  readonly label: string;
}

interface ChoiceListProps<T extends string> {
  readonly options: readonly Choice<T>[];
  readonly selected: T | undefined;
  readonly onSelect: (value: T) => void;
}

export function ChoiceList<T extends string>({ options, selected, onSelect }: ChoiceListProps<T>) {
  return (
    <View accessibilityRole="radiogroup" style={styles.list}>
      {options.map((option) => {
        const checked = option.value === selected;

        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            onPress={() => {
              onSelect(option.value);
            }}
            style={({ pressed }) => [
              styles.choice,
              checked && styles.checked,
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.dot, checked && styles.dotChecked]} />
            <Text style={styles.label}>{option.label}</Text>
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
    padding: spacing.md,
    borderColor: colors.line,
    borderRadius: radii.md,
    borderWidth: sizes.hairline,
    backgroundColor: colors.surface,
  },
  checked: {
    borderColor: colors.primary,
  },
  pressed: {
    backgroundColor: colors.line,
  },
  dot: {
    width: spacing.lg,
    height: spacing.lg,
    borderColor: colors.lineStrong,
    borderRadius: radii.full,
    borderWidth: sizes.hairline,
  },
  dotChecked: {
    borderColor: colors.primary,
    borderWidth: spacing.xs,
  },
  label: {
    ...typography.body,
    color: colors.text,
  },
});
