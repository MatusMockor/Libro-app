import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { summaryPageOf, PROFILE_PAGE_SIZE } from './http-profiles';
import { mapOutcome } from './map-outcome';
import { offsetOf, type Page, type PageCursor } from './paging';
import type { SocialActions } from './profile-services';
import type { ProfileSummary, ReportReason } from './profile-types';

export class HttpSocialActions implements SocialActions {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  follow(userId: string): Promise<Outcome<void>> {
    return settle(() =>
      this.client.PUT('/v1/profiles/{userId}/follow', { params: { path: { userId } } }),
    );
  }

  unfollow(userId: string): Promise<Outcome<void>> {
    return settle(() =>
      this.client.DELETE('/v1/profiles/{userId}/follow', { params: { path: { userId } } }),
    );
  }

  block(userId: string): Promise<Outcome<void>> {
    return settle(() =>
      this.client.PUT('/v1/profiles/{userId}/block', { params: { path: { userId } } }),
    );
  }

  unblock(userId: string): Promise<Outcome<void>> {
    return settle(() =>
      this.client.DELETE('/v1/profiles/{userId}/block', { params: { path: { userId } } }),
    );
  }

  async blocked(cursor: PageCursor | undefined): Promise<Outcome<Page<ProfileSummary>>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/me/blocks', {
        params: { query: { limit: PROFILE_PAGE_SIZE, offset: offsetOf(cursor) } },
      }),
    );

    return mapOutcome(outcome, summaryPageOf);
  }

  report(userId: string, reason: ReportReason, text: string): Promise<Outcome<void>> {
    const trimmed = text.trim();

    return settle(() =>
      this.client.POST('/v1/reports', {
        body: {
          targetType: 'user',
          targetId: userId,
          reason,
          ...(trimmed === '' ? {} : { text: trimmed }),
        },
      }),
    );
  }
}
