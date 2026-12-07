import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { mapOutcome } from '../data/map-outcome';
import { nextOf, textCursorOf, type Page, type PageCursor } from '../data/paging';
import type { ProfileReviews } from './profile-services';
import type { Review } from './profile-types';

export const REVIEW_PAGE_SIZE = 20;

export class HttpProfileReviews implements ProfileReviews {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async of(userId: string, cursor: PageCursor | undefined): Promise<Outcome<Page<Review>>> {
    const textCursor = textCursorOf(cursor);
    const outcome = await settle(() =>
      this.client.GET('/v1/profiles/{userId}/reviews', {
        params: {
          path: { userId },
          query: {
            limit: REVIEW_PAGE_SIZE,
            ...(textCursor === undefined ? {} : { cursor: textCursor }),
          },
        },
      }),
    );

    return mapOutcome(outcome, (page) => ({ items: page.items, next: nextOf(page.nextCursor) }));
  }
}
