import type { ReactNode } from 'react';
import type { Activity, ReactionOption } from '../../feed/activity-feed';
import type { CongratulationControl } from '../../home/use-congratulations';
import type { PostResponseControl } from '../../home/use-post-responses';
import { PostCard } from './post-card';
import { BookFinishedCard, ReadingStartedCard } from './reading-activity-card';

export interface ActivityContext {
  readonly myUserId: string | undefined;
  readonly reactionOptions: readonly ReactionOption[];
  readonly posts: PostResponseControl;
  readonly congratulations: CongratulationControl;
  readonly finishedReadingIds: ReadonlySet<string>;
  readonly onPhotoFailed: () => void;
}

type ActivityView = (activity: Activity, context: ActivityContext) => ReactNode;

function isMine(activity: Activity, context: ActivityContext): boolean {
  return context.myUserId === undefined || activity.actorId === context.myUserId;
}

const ACTIVITY_VIEWS: Readonly<Record<Activity['kind'], ActivityView>> = {
  post: (activity, context) =>
    activity.post === null ? null : (
      <PostCard
        post={context.posts.view(activity.post)}
        myUserId={context.myUserId}
        reactionOptions={context.reactionOptions}
        control={context.posts}
      />
    ),
  reading_started: (activity, context) =>
    activity.reading === null ? null : (
      <ReadingStartedCard
        activity={activity}
        reading={activity.reading}
        mine={isMine(activity, context)}
        finished={context.finishedReadingIds.has(activity.reading.readingId)}
      />
    ),
  book_finished: (activity, context) =>
    activity.reading === null ? null : (
      <BookFinishedCard
        activity={activity}
        reading={activity.reading}
        mine={isMine(activity, context)}
        congratulations={context.congratulations}
        onPhotoFailed={context.onPhotoFailed}
      />
    ),
};

export function isKnownActivity(activity: Activity): boolean {
  return Object.hasOwn(ACTIVITY_VIEWS, activity.kind);
}

export function finishedReadingIdsOf(activities: readonly Activity[]): ReadonlySet<string> {
  return new Set(
    activities.flatMap((activity) =>
      activity.kind === 'book_finished' && activity.reading !== null
        ? [activity.reading.readingId]
        : [],
    ),
  );
}

interface ActivityItemProps {
  readonly activity: Activity;
  readonly context: ActivityContext;
}

export function ActivityItem({ activity, context }: ActivityItemProps) {
  if (!isKnownActivity(activity)) {
    return null;
  }

  return ACTIVITY_VIEWS[activity.kind](activity, context);
}
