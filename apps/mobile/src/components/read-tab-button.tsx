import type { BottomTabBarButtonProps } from 'expo-router/tabs';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { colors, radii, sizes, spacing, typography } from '../theme/tokens';

export function ReadTabButton({ onPress, accessibilityState, testID }: BottomTabBarButtonProps) {
  return (
    <View style={styles.slot}>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={accessibilityState}
        onPress={onPress}
        testID={testID}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Text style={styles.label}>{t('tabs.read')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  slot: {
    flex: 1,
    alignItems: 'center',
  },
  button: {
    width: sizes.readTabButton,
    height: sizes.readTabButton,
    marginTop: -spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: spacing.xs,
    borderColor: colors.paper,
    backgroundColor: colors.primary,
  },
  pressed: {
    backgroundColor: colors.primaryPressed,
  },
  label: {
    ...typography.label,
    color: colors.onPrimary,
  },
});
