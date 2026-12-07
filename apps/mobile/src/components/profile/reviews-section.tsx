import { useCallback } from 'react';
import { t } from '../../i18n';
import type { PageCursor } from '../../profile/paging';
import { usePagedList } from '../../profile/use-paged-list';
import { useAppServices } from '../../services/app-services-context';
import { PagedListView } from './paged-list-view';
import { ReviewCard } from './review-card';

interface ReviewsSectionProps {
  readonly userId: string;
  readonly own: boolean;
}

export function ReviewsSection({ userId, own }: ReviewsSectionProps) {
  const { profile } = useAppServices();
  const loader = useCallback(
    (cursor: PageCursor | undefined) => profile.reviews.of(userId, cursor),
    [profile, userId],
  );
  const list = usePagedList(loader, (review) => review.readingId);

  return (
    <PagedListView
      list={list}
      emptyMessage={t(own ? 'profile.reviews.emptyOwn' : 'profile.reviews.emptyOther')}
      failedMessage={t('profile.reviews.loadFailed')}
      renderItem={(review) => <ReviewCard key={review.readingId} review={review} />}
    />
  );
}
