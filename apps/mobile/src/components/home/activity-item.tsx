import type { ReactNode } from 'react';
import type { Activity, Post, ReactionOption } from '../../feed/activity-feed';
import { PostCard } from './post-card';
import { BookFinishedCard, ReadingStartedCard } from './reading-activity-card';

export interface ActivityContext {
  readonly myUserId: string | undefined;
  readonly reactionOptions: readonly ReactionOption[];
  readonly onPostChanged: (post: Post) => void;
}

type ActivityView = (activity: Activity, context: ActivityContext) => ReactNode;

function isMine(activity: Activity, context: ActivityContext): boolean {
  return context.myUserId === undefined || activity.actorId === context.myUserId;
}

const ACTIVITY_VIEWS: Readonly<Record<Activity['kind'], ActivityView>> = {
  post: (activity, context) =>
    activity.post === null ? null : (
      <PostCard
        post={activity.post}
        myUserId={context.myUserId}
        reactionOptions={context.reactionOptions}
        onPostChanged={context.onPostChanged}
      />
    ),
  reading_started: (activity, context) =>
    activity.reading === null ? null : (
      <ReadingStartedCard
        activity={activity}
        reading={activity.reading}
        mine={isMine(activity, context)}
      />
    ),
  book_finished: (activity, context) =>
    activity.reading === null ? null : (
      <BookFinishedCard
        activity={activity}
        reading={activity.reading}
        mine={isMine(activity, context)}
      />
    ),
};

export function isKnownActivity(activity: Activity): boolean {
  return Object.hasOwn(ACTIVITY_VIEWS, activity.kind);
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
