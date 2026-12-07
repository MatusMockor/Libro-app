import { Image, StyleSheet, Text, View } from 'react-native';
import { MAX_POST_PHOTOS } from '../../feed/posts';
import type { PostPhotoView } from '../../feed/use-post-photos';
import { translateWith } from '../../home/format';
import { t } from '../../i18n';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';
import { SmallButton } from './small-button';

interface PostPhotoPickerProps {
  readonly photos: readonly PostPhotoView[];
  readonly canAdd: boolean;
  readonly disabled: boolean;
  readonly onAdd: () => void;
  readonly onRemove: (key: string) => void;
}

export function PostPhotoPicker({
  photos,
  canAdd,
  disabled,
  onAdd,
  onRemove,
}: PostPhotoPickerProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {translateWith('feed.postPhotos', { count: photos.length, max: MAX_POST_PHOTOS })}
      </Text>
      {photos.length === 0 ? null : (
        <View style={styles.thumbnails}>
          {photos.map((photo, index) => {
            const position = index + 1;

            return (
              <View key={photo.key} style={styles.thumbnail}>
                <Image
                  accessibilityIgnoresInvertColors
                  accessibilityLabel={translateWith('feed.postPhotoLabel', { position })}
                  source={{ uri: photo.uri }}
                  style={styles.image}
                />
                <SmallButton
                  label={t('feed.removePhoto')}
                  accessibilityLabel={translateWith('feed.removePhotoAt', { position })}
                  disabled={disabled}
                  onPress={() => {
                    onRemove(photo.key);
                  }}
                />
              </View>
            );
          })}
        </View>
      )}
      {canAdd ? (
        <SmallButton label={t('feed.addPhoto')} disabled={disabled} onPress={onAdd} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: spacing.sm,
  },
  label: {
    ...typography.label,
    color: colors.textSecondary,
  },
  thumbnails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  thumbnail: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  image: {
    width: sizes.photoPreview,
    height: sizes.photoPreview,
    borderRadius: radii.md,
    backgroundColor: colors.line,
  },
});
