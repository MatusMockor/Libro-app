import type { ApiClient } from '../api';
import { settle, succeeded, type Outcome } from '../auth/outcome';
import type { ReviewDraft } from './reading-types';

export const READING_ALREADY_FINISHED = 'reading_already_finished';

export interface ReadingCompletion {
  finish(readingId: string): Promise<Outcome<void>>;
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
