import { StyleSheet, Text, View } from 'react-native';
import { readerName } from '../../data/format';
import { t } from '../../i18n';
import { colors, radii, spacing, typography } from '../../theme/tokens';

interface ReaderLabelProps {
  readonly profile:
    | { readonly handle: string; readonly displayName: string | null; readonly official: boolean }
    | null
    | undefined;
}

export function ReaderLabel({ profile }: ReaderLabelProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.name}>{readerName(profile)}</Text>
      {profile?.official === true ? <Text style={styles.badge}>{t('home.official')}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: spacing.sm,
  },
  name: {
    ...typography.label,
    color: colors.text,
    flexShrink: 1,
  },
  badge: {
    ...typography.caption,
    overflow: 'hidden',
    borderRadius: radii.sm,
    paddingHorizontal: spacing.xs,
    backgroundColor: colors.saffron,
    color: colors.text,
  },
});
