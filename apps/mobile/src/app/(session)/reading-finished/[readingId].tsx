import { useLocalSearchParams, useRouter } from 'expo-router';
import { FormMessage } from '../../../components/form-message';
import { LoadingScreen } from '../../../components/loading-screen';
import { PrimaryButton } from '../../../components/primary-button';
import { ReadingScreen } from '../../../components/reading/reading-screen';
import { ReviewForm } from '../../../components/reading/review-form';
import { TreeCard } from '../../../components/reading/tree-card';
import { t } from '../../../i18n';
import { useFocusVisit } from '../../../navigation/use-focus-visit';
import { readingProblemText } from '../../../reading/reading-problems';
import type { ReadingTree, SavedReview } from '../../../reading/reading-types';
import { useFinishedReading } from '../../../reading/use-finished-reading';
import { useReview } from '../../../reading/use-review';
import { sizes } from '../../../theme/tokens';

export default function ReadingFinishedRoute() {
  const { readingId } = useLocalSearchParams<{ readingId: string }>();

  return <ReadingFinishedScreen key={readingId} readingId={readingId} />;
}

function ReadingFinishedScreen({ readingId }: { readonly readingId: string }) {
  const router = useRouter();
  const { view, retry } = useFinishedReading(readingId);

  const leave = () => {
    router.dismissTo('/read');
  };

  if (view.kind === 'loading') {
    return <LoadingScreen />;
  }

  if (view.kind === 'failed') {
    return (
      <ReadingScreen
        title={t('reading.finished.title')}
        close={{ label: t('reading.session.close'), onPress: leave }}
      >
        <FormMessage message={readingProblemText(view.problem)} />
        <PrimaryButton label={t('reading.common.retry')} onPress={retry} />
      </ReadingScreen>
    );
  }

  if (view.kind === 'notFinished') {
    return (
      <ReadingScreen
        title={t('reading.finished.title')}
        close={{ label: t('reading.session.close'), onPress: leave }}
      >
        <FormMessage message={t('reading.errors.readingNotFinished')} />
      </ReadingScreen>
    );
  }

  return (
    <FinishedReview readingId={readingId} tree={view.tree} saved={view.review} onLeave={leave} />
  );
}

interface FinishedReviewProps {
  readonly readingId: string;
  readonly tree: ReadingTree;
  readonly saved: SavedReview | undefined;
  readonly onLeave: () => void;
}

function FinishedReview({ readingId, tree, saved, onLeave }: FinishedReviewProps) {
  const review = useReview(readingId, saved);
  const beginVisit = useFocusVisit();

  const submit = async () => {
    const stillHere = beginVisit();
    if ((await review.submit(stillHere)) && stillHere()) {
      onLeave();
    }
  };

  return (
    <ReadingScreen title={t('reading.finished.title')} subtitle={t('reading.finished.intro')}>
      <TreeCard
        tree={{ kind: 'loaded', tree: { ok: true, value: tree } }}
        height={sizes.treeLarge}
      />
      <ReviewForm review={review} onSubmit={() => void submit()} onSkip={onLeave} />
    </ReadingScreen>
  );
}
