import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import type { ProfileSummary } from '../../profile/profile-types';
import { handleOf, labelsOf } from '../../profile/text-format';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';
import { Avatar } from './avatar';
import { OfficialBadge } from './official-badge';

interface ProfileRowProps {
  readonly profile: ProfileSummary;
  readonly onPress: () => void;
  readonly action?: ReactNode;
}

export function ProfileRow({ profile, onPress, action }: ProfileRowProps) {
  const name = profile.displayName ?? profile.handle;

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityLabel={labelsOf([
          name,
          handleOf(profile.handle),
          ...(profile.official ? [t('profile.official')] : []),
        ])}
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.person, pressed && styles.pressed]}
      >
        <Avatar avatar={profile.avatar} preset={profile.avatarPreset} name={name} size="small" />
        <View style={styles.names}>
          <Text style={styles.name}>{name}</Text>
          <Text style={styles.handle}>{handleOf(profile.handle)}</Text>
          {profile.official ? <OfficialBadge /> : null}
        </View>
      </Pressable>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderRadius: radii.lg,
    borderWidth: sizes.hairline,
    padding: spacing.md,
  },
  person: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radii.md,
  },
  pressed: {
    backgroundColor: colors.line,
  },
  names: {
    flex: 1,
    gap: spacing.xxs,
  },
  name: {
    ...typography.label,
    color: colors.text,
  },
  handle: {
    ...typography.caption,
    color: colors.textMuted,
  },
});
