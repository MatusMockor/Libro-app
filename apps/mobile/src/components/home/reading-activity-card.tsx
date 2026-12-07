import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Activity, ActivityReading } from '../../feed/activity-feed';
import { bookAuthors, bookTitle, formatDate, translateWith } from '../../home/format';
import type { CongratulationControl } from '../../home/use-congratulations';
import { t } from '../../i18n';
import { colors, spacing, typography } from '../../theme/tokens';
import { Card } from './card';
import { Photo } from './photo';
import { ReaderLabel } from './reader-label';
import { SmallButton } from './small-button';
import { InlineProblem } from './state-views';

const MAX_STARS = 5;

interface ReadingActivityProps {
  readonly activity: Activity;
  readonly reading: ActivityReading;
  readonly mine: boolean;
}

interface ReadingStartedProps extends ReadingActivityProps {
  readonly finished: boolean;
}

export function ReadingStartedCard({ activity, reading, mine, finished }: ReadingStartedProps) {
  const router = useRouter();

  return (
    <ReadingFrame activity={activity} reading={reading} headline={t('feed.readingStarted')}>
      {mine || finished ? null : (
        <SmallButton
          label={t('feed.addInsight')}
          onPress={() => {
            router.push(
              `/insight/${reading.readingId}?book=${encodeURIComponent(bookTitle(reading.book))}`,
            );
          }}
        />
      )}
    </ReadingFrame>
  );
}

interface BookFinishedProps extends ReadingActivityProps {
  readonly congratulations: CongratulationControl;
  readonly onPhotoFailed: () => void;
}

export function BookFinishedCard({
  activity,
  reading,
  mine,
  congratulations,
  onPhotoFailed,
}: BookFinishedProps) {
  return (
    <ReadingFrame activity={activity} reading={reading} headline={t('feed.bookFinished')}>
      {reading.review === null ? null : (
        <ReviewSummary review={reading.review} onPhotoFailed={onPhotoFailed} />
      )}
      {mine ? null : <Congratulate readingId={reading.readingId} control={congratulations} />}
    </ReadingFrame>
  );
}

interface ReadingFrameProps {
  readonly activity: Activity;
  readonly reading: ActivityReading;
  readonly headline: string;
  readonly children: ReactNode;
}

function ReadingFrame({ activity, reading, headline, children }: ReadingFrameProps) {
  const authors = bookAuthors(reading.book);

  return (
    <Card>
      <View style={styles.header}>
        <ReaderLabel profile={activity.actor} />
        <Text style={styles.date}>{formatDate(activity.createdAt)}</Text>
      </View>
      <Text style={styles.headline}>{headline}</Text>
      <Text style={styles.book}>{bookTitle(reading.book)}</Text>
      {authors === undefined ? null : <Text style={styles.meta}>{authors}</Text>}
      {children}
    </Card>
  );
}

interface ReviewSummaryProps {
  readonly review: NonNullable<ActivityReading['review']>;
  readonly onPhotoFailed: () => void;
}

function ReviewSummary({ review, onPhotoFailed }: ReviewSummaryProps) {
  const rating = Math.min(MAX_STARS, Math.max(0, Math.round(review.rating)));

  return (
    <View style={styles.review}>
      <Text accessibilityLabel={translateWith('feed.rating', { rating })} style={styles.stars}>
        {'★'.repeat(rating) + '☆'.repeat(MAX_STARS - rating)}
      </Text>
      {review.text === null ? null : <Text style={styles.reviewText}>{review.text}</Text>}
      {review.photo === null ? null : (
        <Photo photo={review.photo} label={t('feed.reviewPhoto')} onRetry={onPhotoFailed} />
      )}
    </View>
  );
}

interface CongratulateProps {
  readonly readingId: string;
  readonly control: CongratulationControl;
}

function Congratulate({ readingId, control }: CongratulateProps) {
  if (control.isDone(readingId)) {
    return <Text style={styles.done}>{t('feed.congratulated')}</Text>;
  }

  return (
    <View style={styles.action}>
      <SmallButton
        label={t('feed.congratulate')}
        disabled={control.isPending(readingId)}
        onPress={() => {
          control.congratulate(readingId);
        }}
      />
      <InlineProblem problem={control.problemOf(readingId)} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  date: {
    ...typography.caption,
    color: colors.textMuted,
  },
  headline: {
    ...typography.label,
    color: colors.leafDark,
  },
  book: {
    ...typography.heading,
    color: colors.text,
  },
  meta: {
    ...typography.body,
    color: colors.textSecondary,
  },
  review: {
    gap: spacing.xs,
  },
  stars: {
    ...typography.heading,
    color: colors.saffronDark,
  },
  reviewText: {
    ...typography.body,
    color: colors.text,
  },
  action: {
    gap: spacing.xs,
  },
  done: {
    ...typography.label,
    color: colors.leafDark,
  },
});
