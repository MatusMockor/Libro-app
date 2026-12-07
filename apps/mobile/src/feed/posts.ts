import type { components } from '@libro/contracts';
import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { mapOutcome } from '../home/page';

export type BookChoice = components['schemas']['BookSearch']['items'][number];

export const POST_TEXT_MAX_LENGTH = 2000;
export const POST_PLACE_MAX_LENGTH = 100;
export const BOOK_QUERY_MIN_LENGTH = 2;
export const BOOK_QUERY_MAX_LENGTH = 100;

const BOOK_RESULTS = 8;

export interface NewPost {
  readonly text: string;
  readonly place: string;
  readonly workId: string | undefined;
}

export interface Posts {
  create(post: NewPost): Promise<Outcome<void>>;
  searchBooks(query: string): Promise<Outcome<readonly BookChoice[]>>;
}

export class HttpPosts implements Posts {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async create(post: NewPost): Promise<Outcome<void>> {
    const place = post.place.trim();
    const outcome = await settle(() =>
      this.client.POST('/v1/posts', {
        body: {
          text: post.text.trim(),
          workId: post.workId ?? null,
          place: place === '' ? null : place,
        },
      }),
    );

    return mapOutcome(outcome, () => undefined);
  }

  async searchBooks(query: string): Promise<Outcome<readonly BookChoice[]>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/books', {
        params: { query: { q: query.trim(), limit: BOOK_RESULTS } },
      }),
    );

    return mapOutcome(outcome, (value) => value.items);
  }
}
