import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../../i18n';
import { colors, sizes, spacing, typography } from '../../theme/tokens';

const STARS = [1, 2, 3, 4, 5] as const;
const FILLED_STAR = '★';
const EMPTY_STAR = '☆';

interface StarRatingProps {
  readonly rating: number;
  readonly onChange: (rating: number) => void;
  readonly disabled: boolean;
}

export function StarRating({ rating, onChange, disabled }: StarRatingProps) {
  return (
    <View style={styles.rating}>
      <Text style={styles.label}>{t('reading.review.rating')}</Text>
      <View accessibilityRole="radiogroup" style={styles.stars}>
        {STARS.map((star) => (
          <Pressable
            key={star}
            accessibilityRole="radio"
            accessibilityLabel={t('reading.review.star', { count: star })}
            accessibilityState={{ checked: rating === star, disabled }}
            disabled={disabled}
            onPress={() => {
              onChange(star);
            }}
            style={styles.star}
          >
            <Text style={[styles.glyph, star <= rating && styles.filled]}>
              {star <= rating ? FILLED_STAR : EMPTY_STAR}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  rating: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: colors.textSecondary,
  },
  stars: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  star: {
    width: sizes.starButton,
    height: sizes.starButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: {
    ...typography.title,
    color: colors.textMuted,
  },
  filled: {
    color: colors.saffronDark,
  },
});
