import { Image, StyleSheet, Text, TextInput, View } from 'react-native';
import { t } from '../../i18n';
import type { ReviewFormState } from '../../reading/use-review';
import { colors, radii, sizes, spacing, typography } from '../../theme/tokens';
import { FormMessage } from '../form-message';
import { OutlineButton } from '../outline-button';
import { PrimaryButton } from '../primary-button';
import { TextButton } from '../text-button';
import { StarRating } from './star-rating';

interface ReviewFormProps {
  readonly review: ReviewFormState;
  readonly onSubmit: () => void;
  readonly onSkip: () => void;
}

export function ReviewForm({ review, onSubmit, onSkip }: ReviewFormProps) {
  const label = t('reading.review.text');
  const error = review.textProblem === undefined ? undefined : t(review.textProblem);

  return (
    <View style={styles.form}>
      <StarRating rating={review.rating} onChange={review.setRating} disabled={review.busy} />
      <View style={styles.field}>
        <Text style={styles.label}>{label}</Text>
        <TextInput
          accessibilityLabel={
            error === undefined ? label : t('common.fieldWithError', { label, error })
          }
          editable={!review.busy}
          multiline
          onChangeText={review.setText}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, error !== undefined && styles.invalid]}
          textAlignVertical="top"
          value={review.text}
        />
        <Text style={[styles.note, error !== undefined && styles.error]}>
          {error ?? t('reading.review.textHint')}
        </Text>
      </View>
      {review.photoUri === undefined ? (
        <OutlineButton
          label={t('reading.review.addPhoto')}
          disabled={review.busy}
          onPress={() => void review.pickPhoto()}
        />
      ) : (
        <View style={styles.photo}>
          <Image
            accessibilityLabel={t('reading.review.photoLabel')}
            source={{ uri: review.photoUri }}
            style={styles.preview}
          />
          <View style={styles.photoActions}>
            <TextButton
              label={t('reading.review.changePhoto')}
              disabled={review.busy}
              onPress={() => void review.pickPhoto()}
            />
            <TextButton
              label={t('reading.review.removePhoto')}
              disabled={review.busy}
              onPress={review.removePhoto}
            />
          </View>
        </View>
      )}
      <FormMessage message={review.message} />
      <PrimaryButton
        label={review.saving ? t('reading.review.saving') : t('reading.review.submit')}
        disabled={review.busy}
        onPress={onSubmit}
      />
      <TextButton label={t('reading.review.skip')} disabled={review.busy} onPress={onSkip} />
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
    minHeight: sizes.multilineInputHeight,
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
