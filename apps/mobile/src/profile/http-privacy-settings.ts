import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';
import type { PrivacySettings } from './profile-services';
import type { ReadingPrivacy, ReadingPrivacyChanges } from './profile-types';

export class HttpPrivacySettings implements PrivacySettings {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  readingPrivacy(): Promise<Outcome<ReadingPrivacy>> {
    return settle(() => this.client.GET('/v1/me/reading-privacy'));
  }

  updateReadingPrivacy(changes: ReadingPrivacyChanges): Promise<Outcome<ReadingPrivacy>> {
    return settle(() => this.client.PUT('/v1/me/reading-privacy', { body: changes }));
  }
}
