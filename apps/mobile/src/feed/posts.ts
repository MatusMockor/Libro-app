import type { components } from '@libro/contracts';
import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { mapOutcome, offsetPage, type Page } from '../home/page';
import type { Post } from './activity-feed';

export type BookChoice = components['schemas']['BookSearch']['items'][number];

export const POST_TEXT_MAX_LENGTH = 2000;
export const POST_PLACE_MAX_LENGTH = 100;
export const BOOK_QUERY_MIN_LENGTH = 2;
export const BOOK_QUERY_MAX_LENGTH = 100;
export const BOOK_RESULTS_PAGE_SIZE = 8;

export interface NewPost {
  readonly text: string;
  readonly place: string;
  readonly workId: string | undefined;
}

export interface Posts {
  create(post: NewPost): Promise<Outcome<Post>>;
  find(postId: string): Promise<Outcome<Post>>;
  searchBooks(
    query: string,
    offset: number | undefined,
  ): Promise<Outcome<Page<BookChoice, number>>>;
}

export class HttpPosts implements Posts {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  create(post: NewPost): Promise<Outcome<Post>> {
    const place = post.place.trim();

    return settle(() =>
      this.client.POST('/v1/posts', {
        body: {
          text: post.text.trim(),
          workId: post.workId ?? null,
          place: place === '' ? null : place,
        },
      }),
    );
  }

  find(postId: string): Promise<Outcome<Post>> {
    return settle(() => this.client.GET('/v1/posts/{postId}', { params: { path: { postId } } }));
  }

  async searchBooks(
    query: string,
    offset: number | undefined,
  ): Promise<Outcome<Page<BookChoice, number>>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/books', {
        params: { query: { q: query.trim(), limit: BOOK_RESULTS_PAGE_SIZE, offset: offset ?? 0 } },
      }),
    );

    return mapOutcome(outcome, offsetPage);
  }
}
