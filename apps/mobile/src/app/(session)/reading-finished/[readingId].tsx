import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import type { Outcome } from '../../../auth/outcome';
import { ReadingScreen } from '../../../components/reading/reading-screen';
import { ReviewForm } from '../../../components/reading/review-form';
import { TreeCard } from '../../../components/reading/tree-card';
import { t } from '../../../i18n';
import type { ReadingTree } from '../../../reading/reading-types';
import { useReview } from '../../../reading/use-review';
import { useScreenPresence } from '../../../reading/use-screen-presence';
import { useAppServices } from '../../../services/app-services-context';
import { sizes } from '../../../theme/tokens';

export default function ReadingFinishedScreen() {
  const router = useRouter();
  const { readingId } = useLocalSearchParams<{ readingId: string }>();
  const { trees } = useAppServices().reading;
  const review = useReview(readingId);
  const isPresent = useScreenPresence();
  const [tree, setTree] = useState<Outcome<ReadingTree> | undefined>(undefined);

  useEffect(() => {
    void trees.treeOf(readingId).then(setTree);
  }, [trees, readingId]);

  const leave = () => {
    router.dismissTo('/read');
  };

  const submit = async () => {
    if ((await review.submit()) && isPresent()) {
      leave();
    }
  };

  return (
    <ReadingScreen title={t('reading.finished.title')} subtitle={t('reading.finished.intro')}>
      <TreeCard tree={tree} height={sizes.treeLarge} />
      <ReviewForm review={review} onSubmit={() => void submit()} onSkip={leave} />
    </ReadingScreen>
  );
}
