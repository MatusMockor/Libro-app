import type { ApiClient } from '../api';
import { HttpClubEvents, type ClubEvents } from '../club-events/club-events';
import { HttpActivityFeed, type ActivityFeed, type PostResponses } from '../feed/activity-feed';
import { HttpEncouragements, type Encouragements } from '../feed/encouragements';
import { HttpPostReports, type PostReports } from '../feed/post-reports';
import { HttpPosts, type Posts } from '../feed/posts';
import { HttpCurrentReader, type CurrentReader } from './current-reader';
import { HttpGrowingTrees, type GrowingTrees } from './growing-trees';
import { HttpLiveReading, type LiveReading } from './live-reading';

export interface HomeServices {
  readonly currentReader: CurrentReader;
  readonly liveReading: LiveReading;
  readonly clubEvents: ClubEvents;
  readonly growingTrees: GrowingTrees;
  readonly activityFeed: ActivityFeed;
  readonly postResponses: PostResponses;
  readonly posts: Posts;
  readonly encouragements: Encouragements;
  readonly postReports: PostReports;
}

export function createHomeServices(api: ApiClient): HomeServices {
  const feed = new HttpActivityFeed(api);

  return {
    currentReader: new HttpCurrentReader(api),
    liveReading: new HttpLiveReading(api),
    clubEvents: new HttpClubEvents(api),
    growingTrees: new HttpGrowingTrees(api),
    activityFeed: feed,
    postResponses: feed,
    posts: new HttpPosts(api),
    encouragements: new HttpEncouragements(api),
    postReports: new HttpPostReports(api),
  };
}
