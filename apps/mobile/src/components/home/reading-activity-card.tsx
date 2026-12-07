import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { ApiProblem } from '../../api';
import type { Activity, ActivityReading } from '../../feed/activity-feed';
import { bookAuthors, bookTitle, formatDate } from '../../home/format';
import { t } from '../../i18n';
import { useAppServices } from '../../services/app-services-context';
import { useSubmission } from '../../services/use-submission';
import { colors, spacing, typography } from '../../theme/tokens';
import { Card } from './card';
import { ReaderLabel } from './reader-label';
import { SmallButton } from './small-button';
import { InlineProblem } from './state-views';

const MAX_STARS = 5;

interface ReadingActivityProps {
  readonly activity: Activity;
  readonly reading: ActivityReading;
  readonly mine: boolean;
}

export function ReadingStartedCard({ activity, reading, mine }: ReadingActivityProps) {
  const router = useRouter();

  return (
    <ReadingFrame activity={activity} reading={reading} headline={t('feed.readingStarted')}>
      {mine ? null : (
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

export function BookFinishedCard({ activity, reading, mine }: ReadingActivityProps) {
  return (
    <ReadingFrame activity={activity} reading={reading} headline={t('feed.bookFinished')}>
      {reading.review === null ? null : <ReviewSummary review={reading.review} />}
      {mine ? null : <Congratulate readingId={reading.readingId} />}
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

function ReviewSummary({ review }: { readonly review: NonNullable<ActivityReading['review']> }) {
  const rating = Math.min(MAX_STARS, Math.max(0, Math.round(review.rating)));

  return (
    <View style={styles.review}>
      <Text
        accessibilityLabel={t('feed.rating').replace('{rating}', rating.toString())}
        style={styles.stars}
      >
        {'★'.repeat(rating) + '☆'.repeat(MAX_STARS - rating)}
      </Text>
      {review.text === null ? null : <Text style={styles.reviewText}>{review.text}</Text>}
    </View>
  );
}

function Congratulate({ readingId }: { readonly readingId: string }) {
  const { home } = useAppServices();
  const submission = useSubmission();
  const [done, setDone] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | undefined>(undefined);

  if (done) {
    return <Text style={styles.done}>{t('feed.congratulated')}</Text>;
  }

  return (
    <View style={styles.action}>
      <SmallButton
        label={t('feed.congratulate')}
        disabled={submission.busy}
        onPress={() =>
          void submission.run(async () => {
            setProblem(undefined);
            const outcome = await home.encouragements.congratulate(readingId);
            if (!outcome.ok) {
              setProblem(outcome.problem);
              return;
            }

            setDone(true);
          })
        }
      />
      <InlineProblem problem={problem} />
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
