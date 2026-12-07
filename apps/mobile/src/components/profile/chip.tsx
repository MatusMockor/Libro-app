import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';

interface ChipProps {
  readonly label: string;
  readonly selected?: boolean;
  readonly disabled?: boolean;
  readonly onPress?: () => void;
}

export function Chip({ label, selected = false, disabled = false, onPress }: ChipProps) {
  if (onPress === undefined) {
    return (
      <View style={styles.chip}>
        <Text style={styles.label}>{label}</Text>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, styles.pressable, selected && styles.selected]}
    >
      <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.lineStrong,
    borderRadius: radii.full,
    borderWidth: sizes.hairline,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  pressable: {
    minHeight: sizes.minTouchTarget,
  },
  selected: {
    backgroundColor: colors.leafDark,
    borderColor: colors.leafDark,
  },
  label: {
    ...typography.label,
    color: colors.textSecondary,
  },
  selectedLabel: {
    color: colors.onPrimary,
  },
});
