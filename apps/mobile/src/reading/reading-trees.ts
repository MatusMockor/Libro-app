import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import type { ReadingTree } from './reading-types';

export interface ReadingTrees {
  treeOf(readingId: string): Promise<Outcome<ReadingTree>>;
}

export class HttpReadingTrees implements ReadingTrees {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  treeOf(readingId: string): Promise<Outcome<ReadingTree>> {
    return settle(() =>
      this.client.GET('/v1/readings/{readingId}/tree', { params: { path: { readingId } } }),
    );
  }
}
