import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { mapOutcome } from '../data/map-outcome';

export const INSIGHT_MAX_LENGTH = 300;

export interface Encouragements {
  addInsight(readingId: string, text: string): Promise<Outcome<void>>;
  congratulate(readingId: string): Promise<Outcome<void>>;
}

export class HttpEncouragements implements Encouragements {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async addInsight(readingId: string, text: string): Promise<Outcome<void>> {
    const outcome = await settle(() =>
      this.client.POST('/v1/readings/{readingId}/insights', {
        params: { path: { readingId } },
        body: { text },
      }),
    );

    return mapOutcome(outcome, () => undefined);
  }

  congratulate(readingId: string): Promise<Outcome<void>> {
    return settle(() =>
      this.client.PUT('/v1/readings/{readingId}/congratulation', {
        params: { path: { readingId } },
      }),
    );
  }
}
