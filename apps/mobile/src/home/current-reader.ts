import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import { mapOutcome } from '../data/map-outcome';

export interface CurrentReader {
  id(): Promise<Outcome<string>>;
}

export class HttpCurrentReader implements CurrentReader {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  async id(): Promise<Outcome<string>> {
    const outcome = await settle(() => this.client.GET('/v1/me'));

    return mapOutcome(outcome, (user) => user.id);
  }
}
