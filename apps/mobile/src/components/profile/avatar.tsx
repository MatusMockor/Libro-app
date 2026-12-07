import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { presetIndexOf } from '../../profile/labels';
import type { ProfileAvatar } from '../../profile/profile-types';
import { colors, radii, sizes, typography, type ColorToken } from '../../theme/tokens';

export type AvatarSize = 'small' | 'medium' | 'large';

const DIMENSIONS: Readonly<Record<AvatarSize, number>> = {
  small: sizes.profileAvatarSmall,
  medium: sizes.profileAvatarMedium,
  large: sizes.profileAvatarLarge,
};

const PRESET_COLORS: readonly ColorToken[] = [
  'primary',
  'saffron',
  'leaf',
  'saffronDark',
  'leafDark',
  'primaryPressed',
];

interface AvatarProps {
  readonly avatar: ProfileAvatar | null;
  readonly preset: string | null;
  readonly name: string;
  readonly size: AvatarSize;
}

export function Avatar({ avatar, preset, name, size }: AvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | undefined>(undefined);
  const dimension = DIMENSIONS[size];
  const frame = { width: dimension, height: dimension };
  const url = (size === 'large' ? avatar?.variants.medium : avatar?.variants.small)?.url;
  if (url !== undefined && url !== failedUrl) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        onError={() => {
          setFailedUrl(url);
        }}
        source={{ uri: url }}
        style={[styles.circle, frame]}
        testID="avatar-photo"
      />
    );
  }

  const presetIndex = presetIndexOf(preset);
  const background =
    presetIndex === undefined
      ? colors.line
      : colors[PRESET_COLORS[presetIndex % PRESET_COLORS.length] ?? 'primary'];

  return (
    <View
      style={[styles.circle, styles.placeholder, frame, { backgroundColor: background }]}
      testID={presetIndex === undefined ? 'avatar-initial' : `avatar-preset-${preset ?? ''}`}
    >
      <Text
        style={[
          size === 'small' ? typography.label : typography.title,
          presetIndex === undefined ? styles.initial : styles.presetInitial,
        ]}
      >
        {initialOf(name)}
      </Text>
    </View>
  );
}

function initialOf(name: string): string {
  return Array.from(name.trim())[0]?.toUpperCase() ?? '';
}

const styles = StyleSheet.create({
  circle: {
    borderRadius: radii.full,
    overflow: 'hidden',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: colors.textSecondary,
  },
  presetInitial: {
    color: colors.onPrimary,
  },
});
