import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fill } from '../../profile/text-format';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';

export interface Segment<K extends string> {
  readonly key: K;
  readonly label: string;
}

interface SegmentedControlProps<K extends string> {
  readonly label: string;
  readonly segments: readonly Segment<K>[];
  readonly selected: K | undefined;
  readonly onSelect: (key: K) => void;
  readonly role?: 'tab' | 'radio';
  readonly testID?: string;
  readonly disabled?: boolean;
}

export function SegmentedControl<K extends string>({
  label,
  segments,
  selected,
  onSelect,
  role = 'tab',
  testID,
  disabled = false,
}: SegmentedControlProps<K>) {
  return (
    <View
      accessibilityLabel={label}
      accessibilityRole={role === 'tab' ? 'tablist' : 'radiogroup'}
      style={styles.control}
      testID={testID}
    >
      {segments.map((segment) => {
        const active = segment.key === selected;

        return (
          <Pressable
            key={segment.key}
            accessibilityLabel={
              role === 'radio'
                ? fill('profile.format.labels', { first: label, second: segment.label })
                : segment.label
            }
            accessibilityRole={role}
            accessibilityState={
              role === 'tab' ? { selected: active, disabled } : { checked: active, disabled }
            }
            disabled={disabled}
            onPress={() => {
              onSelect(segment.key);
            }}
            style={[styles.segment, active && styles.active]}
          >
            <Text style={[styles.label, active && styles.activeLabel]}>{segment.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  control: {
    flexDirection: 'row',
    backgroundColor: colors.line,
    borderRadius: radii.full,
    padding: spacing.xxs,
    gap: spacing.xxs,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: sizes.minTouchTarget,
    borderRadius: radii.full,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  active: {
    backgroundColor: colors.surface,
    borderColor: colors.lineStrong,
    borderWidth: sizes.hairline,
  },
  label: {
    ...typography.label,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  activeLabel: {
    color: colors.text,
  },
});
