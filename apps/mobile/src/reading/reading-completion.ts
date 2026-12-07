import type { ApiClient } from '../api';
import { settle, succeeded, type Outcome } from '../auth/outcome';
import type { ReviewDraft, SavedReview } from './reading-types';

export const READING_ALREADY_FINISHED = 'reading_already_finished';
export const REVIEW_NOT_FOUND = 'review_not_found';

export interface ReadingCompletion {
  finish(readingId: string): Promise<Outcome<void>>;
  savedReview(readingId: string): Promise<Outcome<SavedReview | undefined>>;
  review(readingId: string, draft: ReviewDraft): Promise<Outcome<void>>;
}

export class HttpReadingCompletion implements ReadingCompletion {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async finish(readingId: string): Promise<Outcome<void>> {
    const outcome = await settle(() =>
      this.client.POST('/v1/readings/{readingId}/finish', { params: { path: { readingId } } }),
    );
    if (!outcome.ok && outcome.problem.code !== READING_ALREADY_FINISHED) {
      return outcome;
    }

    return succeeded(undefined);
  }

  async savedReview(readingId: string): Promise<Outcome<SavedReview | undefined>> {
    const outcome = await settle(() =>
      this.client.GET('/v1/readings/{readingId}/review', { params: { path: { readingId } } }),
    );
    if (!outcome.ok) {
      return outcome.problem.code === REVIEW_NOT_FOUND ? succeeded(undefined) : outcome;
    }

    const { rating, text, photo } = outcome.value;

    return succeeded({ rating, text: text ?? '', photo: photo ?? undefined });
  }

  async review(readingId: string, draft: ReviewDraft): Promise<Outcome<void>> {
    const text = draft.text.trim();
    const outcome = await settle(() =>
      this.client.PUT('/v1/readings/{readingId}/review', {
        params: { path: { readingId } },
        body: {
          rating: draft.rating,
          text: text === '' ? null : text,
          photoId: draft.photoId ?? null,
        },
      }),
    );
    if (!outcome.ok) {
      return outcome;
    }

    return succeeded(undefined);
  }
}
