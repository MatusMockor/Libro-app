import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { mapOutcome } from './map-outcome';
import { nextOf, offsetOf, type Page, type PageCursor } from './paging';
import type { FollowList, Profiles } from './profile-services';
import type { OwnProfile, Profile, ProfileChanges, ProfileSummary } from './profile-types';

export const PROFILE_PAGE_SIZE = 20;

interface SummaryPage {
  readonly items: ProfileSummary[];
  readonly nextOffset: number | null;
}

export function summaryPageOf(page: SummaryPage): Page<ProfileSummary> {
  return { items: page.items, next: nextOf(page.nextOffset) };
}

export class HttpProfiles implements Profiles {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  own(): Promise<Outcome<OwnProfile>> {
    return settle(() => this.client.GET('/v1/me/profile'));
  }

  async ownUserId(): Promise<Outcome<string>> {
    return mapOutcome(await settle(() => this.client.GET('/v1/me')), (me) => me.id);
  }

  find(userId: string): Promise<Outcome<Profile>> {
    return settle(() => this.client.GET('/v1/profiles/{userId}', { params: { path: { userId } } }));
  }

  update(changes: ProfileChanges): Promise<Outcome<OwnProfile>> {
    return settle(() => this.client.PATCH('/v1/me/profile', { body: changes }));
  }

  async search(
    query: string,
    cursor: PageCursor | undefined,
  ): Promise<Outcome<Page<ProfileSummary>>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/profiles', {
        params: { query: { q: query, limit: PROFILE_PAGE_SIZE, offset: offsetOf(cursor) } },
      }),
    );

    return mapOutcome(outcome, summaryPageOf);
  }

  async followList(
    userId: string,
    list: FollowList,
    cursor: PageCursor | undefined,
  ): Promise<Outcome<Page<ProfileSummary>>> {
    const params = {
      path: { userId },
      query: { limit: PROFILE_PAGE_SIZE, offset: offsetOf(cursor) },
    };
    const outcome = await settle(() =>
      list === 'followers'
        ? this.client.GET('/v1/profiles/{userId}/followers', { params })
        : this.client.GET('/v1/profiles/{userId}/following', { params }),
    );

    return mapOutcome(outcome, summaryPageOf);
  }
}
