import type { components } from '@libro/contracts';
import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { mapOutcome } from '../data/map-outcome';
import { cursorPage, type Page } from '../data/paging';

export type Activity = components['schemas']['Activity'];
export type Post = components['schemas']['Post'];
export type FeedProfile = components['schemas']['FeedProfile'];
export type ActivityReading = components['schemas']['ActivityReading'];
export type ReactionKey = components['schemas']['PostReactionCount']['key'];
export type ReactionOption = components['schemas']['FeedReactions']['reactions'][number];

export const FEED_TABS = ['following', 'community'] as const;
export const ACTIVITY_TYPES = ['all', 'announcements', 'reading', 'posts'] as const;

export type FeedTab = (typeof FEED_TABS)[number];
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export interface ActivityFilter {
  readonly tab: FeedTab;
  readonly type: ActivityType;
}

export const ACTIVITY_PAGE_SIZE = 20;

export interface ActivityFeed {
  page(
    filter: ActivityFilter,
    cursor: string | undefined,
  ): Promise<Outcome<Page<Activity, string>>>;
  reactionOptions(): Promise<Outcome<readonly ReactionOption[]>>;
}

export interface PostResponses {
  like(postId: string): Promise<Outcome<void>>;
  unlike(postId: string): Promise<Outcome<void>>;
  react(postId: string, reaction: ReactionKey): Promise<Outcome<void>>;
  unreact(postId: string, reaction: ReactionKey): Promise<Outcome<void>>;
}

export class HttpActivityFeed implements ActivityFeed, PostResponses {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async page(
    filter: ActivityFilter,
    cursor: string | undefined,
  ): Promise<Outcome<Page<Activity, string>>> {
    const query = {
      tab: filter.tab,
      type: filter.type,
      limit: ACTIVITY_PAGE_SIZE,
      ...(cursor === undefined ? {} : { cursor }),
    };
    const outcome = await settle(() => this.client.GET('/v1/feed/activity', { params: { query } }));

    return mapOutcome(outcome, cursorPage);
  }

  async reactionOptions(): Promise<Outcome<readonly ReactionOption[]>> {
    const outcome = await settle(() => this.client.GET('/v1/feed/reactions'));

    return mapOutcome(outcome, (value) => value.reactions);
  }

  like(postId: string): Promise<Outcome<void>> {
    return settle(() =>
      this.client.PUT('/v1/posts/{postId}/like', { params: { path: { postId } } }),
    );
  }

  unlike(postId: string): Promise<Outcome<void>> {
    return settle(() =>
      this.client.DELETE('/v1/posts/{postId}/like', { params: { path: { postId } } }),
    );
  }

  react(postId: string, reaction: ReactionKey): Promise<Outcome<void>> {
    return settle(() =>
      this.client.PUT('/v1/posts/{postId}/reactions/{reaction}', {
        params: { path: { postId, reaction } },
      }),
    );
  }

  unreact(postId: string, reaction: ReactionKey): Promise<Outcome<void>> {
    return settle(() =>
      this.client.DELETE('/v1/posts/{postId}/reactions/{reaction}', {
        params: { path: { postId, reaction } },
      }),
    );
  }
}
