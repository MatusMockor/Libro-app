import type { ApiClient, SessionBoundClients } from '../api';
import { HttpClubEvents, type ClubEvents } from '../club-events/club-events';
import { HttpActivityFeed, type ActivityFeed, type PostResponses } from '../feed/activity-feed';
import { HttpEncouragements, type Encouragements } from '../feed/encouragements';
import { HttpPostReports, type PostReports } from '../feed/post-reports';
import { HttpPosts, type Posts } from '../feed/posts';
import { HttpMediaUploads } from '../media/http-media-uploads';
import type { LocalFiles } from '../media/local-files';
import {
  SessionScopedPostPhotoUploads,
  type PostPhotoSessions,
  type PostPhotoUploads,
} from '../feed/post-photo-uploads';
import type { PhotoPicker } from '../media/photo-picker';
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
  readonly photoPicker: PhotoPicker;
  readonly photoUploads: PostPhotoUploads;
}

export interface HomeServicesDependencies {
  readonly api: ApiClient;
  readonly photoPicker: PhotoPicker;
  readonly sessionBoundApi: SessionBoundClients;
  readonly localFiles: LocalFiles;
  readonly sessions: PostPhotoSessions;
}

export function createHomeServices(dependencies: HomeServicesDependencies): HomeServices {
  const { api, photoPicker, sessionBoundApi, localFiles, sessions } = dependencies;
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
    photoPicker,
    photoUploads: new SessionScopedPostPhotoUploads(sessionBoundApi, sessions, (bound) => ({
      uploads: new HttpMediaUploads(bound, localFiles),
      posts: new HttpPosts(bound),
    })),
  };
}
