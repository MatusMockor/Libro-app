import { useState } from 'react';
import { Image, StyleSheet, Text } from 'react-native';
import { t } from '../../i18n';
import type { Review } from '../../profile/profile-types';
import { authorsOf, fill, formatDate } from '../../profile/text-format';
import { colors, radii, sizes, typography } from '../../theme/tokens';
import { Card } from './card';
import { CardText } from './card-text';

const MAX_STARS = 5;

export function ReviewCard({ review }: { readonly review: Review }) {
  const rating = Math.min(MAX_STARS, Math.max(0, Math.round(review.rating)));
  const [failedUrl, setFailedUrl] = useState<string | undefined>(undefined);
  const photoUrl = review.photo?.variants.small.url;

  return (
    <Card>
      <CardText tone="title">{review.book?.title ?? t('profile.unknownBook')}</CardText>
      <CardText>{review.book === null ? '' : authorsOf(review.book)}</CardText>
      <Text
        accessibilityLabel={fill('profile.reviews.rating', { rating })}
        accessibilityRole="text"
        style={styles.stars}
      >
        {'★'.repeat(rating) + '☆'.repeat(MAX_STARS - rating)}
      </Text>
      <CardText>{review.text ?? ''}</CardText>
      {photoUrl === undefined || photoUrl === failedUrl ? null : (
        <Image
          accessibilityIgnoresInvertColors
          onError={() => {
            setFailedUrl(photoUrl);
          }}
          source={{ uri: photoUrl }}
          style={styles.photo}
          testID="review-photo"
        />
      )}
      <CardText tone="muted">
        {fill('profile.reviews.finishedOn', { date: formatDate(review.finishedAt) })}
      </CardText>
    </Card>
  );
}

const styles = StyleSheet.create({
  stars: {
    ...typography.heading,
    color: colors.saffronDark,
  },
  photo: {
    borderRadius: radii.md,
    height: sizes.profilePhotoThumb,
    width: sizes.profilePhotoThumb,
  },
});
