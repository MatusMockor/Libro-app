import { Image, StyleSheet, TextInput, View, Text } from 'react-native';
import { t } from '../../i18n';
import type { ReviewFormState } from '../../reading/use-review';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';
import { FormMessage } from '../form-message';
import { OutlineButton } from '../outline-button';
import { PrimaryButton } from '../primary-button';
import { TextButton } from '../text-button';
import { StarRating } from './star-rating';

const REVIEW_LINES = 4;

interface ReviewFormProps {
  readonly review: ReviewFormState;
  readonly onSubmit: () => void;
  readonly onSkip: () => void;
}

export function ReviewForm({ review, onSubmit, onSkip }: ReviewFormProps) {
  const label = t('reading.review.text');
  const note = review.textProblem === undefined ? undefined : t(review.textProblem);

  return (
    <View style={styles.form}>
      <StarRating rating={review.rating} onChange={review.setRating} />
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          multiline
          numberOfLines={REVIEW_LINES}
          onChangeText={review.setText}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, note !== undefined && styles.invalid]}
          textAlignVertical="top"
          value={review.text}
        />
        <Text style={[styles.note, note !== undefined && styles.error]}>
          {note ?? t('reading.review.textHint')}
        </Text>
      </View>
      {review.photo === undefined ? (
        <OutlineButton
          label={t('reading.review.addPhoto')}
          disabled={review.busy}
          onPress={() => void review.pickPhoto()}
        />
      ) : (
        <View style={styles.photo}>
          <Image
            accessibilityLabel={t('reading.review.photoLabel')}
            source={{ uri: review.photo.uri }}
            style={styles.preview}
          />
          {review.busy ? null : (
            <View style={styles.photoActions}>
              <TextButton
                label={t('reading.review.changePhoto')}
                onPress={() => void review.pickPhoto()}
              />
              <TextButton label={t('reading.review.removePhoto')} onPress={review.removePhoto} />
            </View>
          )}
        </View>
      )}
      <FormMessage message={review.message} />
      <PrimaryButton label={t('reading.review.submit')} disabled={review.busy} onPress={onSubmit} />
      <TextButton label={t('reading.review.skip')} onPress={onSkip} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
  field: {
    gap: spacing.xs,
  },
  label: {
    ...typography.label,
    color: colors.textSecondary,
  },
  input: {
    ...typography.body,
    minHeight: sizes.inputHeight * 2,
    padding: spacing.md,
    borderColor: colors.lineStrong,
    borderRadius: radii.md,
    borderWidth: sizes.hairline,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  invalid: {
    borderColor: colors.error,
  },
  note: {
    ...typography.caption,
    color: colors.textMuted,
  },
  error: {
    color: colors.error,
  },
  photo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  preview: {
    width: sizes.photoPreview,
    height: sizes.photoPreview,
    borderRadius: radii.md,
    backgroundColor: colors.line,
  },
  photoActions: {
    flex: 1,
    alignItems: 'flex-start',
  },
});
