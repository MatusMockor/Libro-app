import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import { colors, radii, spacing, typography } from '../../theme/tokens';
import { SmallButton } from './small-button';

export interface PhotoSource {
  readonly width: number;
  readonly height: number;
  readonly variants: { readonly medium: { readonly url: string } };
}

interface PhotoProps {
  readonly photo: PhotoSource;
  readonly label: string;
  readonly onRetry: () => void;
}

export function Photo({ photo, label, onRetry }: PhotoProps) {
  const url = photo.variants.medium.url;
  const [failedUrl, setFailedUrl] = useState<string | undefined>(undefined);

  if (failedUrl === url) {
    return (
      <View accessibilityLabel={label} style={[styles.photo, styles.failed]}>
        <Text role="alert" style={styles.message}>
          {t('home.photoFailed')}
        </Text>
        <SmallButton label={t('home.photoRetry')} onPress={onRetry} />
      </View>
    );
  }

  return (
    <Image
      accessibilityIgnoresInvertColors
      accessibilityLabel={label}
      onError={() => {
        setFailedUrl(url);
      }}
      source={{ uri: url }}
      style={[styles.photo, { aspectRatio: aspectRatioOf(photo) }]}
    />
  );
}

function aspectRatioOf(photo: PhotoSource): number {
  if (photo.width <= 0 || photo.height <= 0) {
    return 1;
  }

  return photo.width / photo.height;
}

const styles = StyleSheet.create({
  photo: {
    width: '100%',
    borderRadius: radii.md,
    backgroundColor: colors.line,
  },
  failed: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
  },
  message: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
