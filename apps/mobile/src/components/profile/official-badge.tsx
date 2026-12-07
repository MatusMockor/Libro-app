import { StyleSheet, Text } from 'react-native';
import { t } from '../../i18n';
import { colors, radii, spacing, typography } from '../../theme/tokens';

export function OfficialBadge() {
  return <Text style={styles.badge}>{t('profile.official')}</Text>;
}

const styles = StyleSheet.create({
  badge: {
    ...typography.caption,
    alignSelf: 'flex-start',
    backgroundColor: colors.saffron,
    borderRadius: radii.full,
    color: colors.text,
    overflow: 'hidden',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
  },
});
