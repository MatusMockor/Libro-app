import type { components } from '@libro/contracts';
import type { ApiClient } from '../api';
import { settle, type Outcome } from '../auth/outcome';

export type ReportReason = components['schemas']['CreateReport']['reason'];

export const REPORT_REASONS: readonly ReportReason[] = [
  'spam',
  'offensive',
  'inappropriate',
  'other',
];
export const REPORT_TEXT_MAX_LENGTH = 500;

export interface PostReports {
  report(postId: string, reason: ReportReason, text: string): Promise<Outcome<void>>;
}

export class HttpPostReports implements PostReports {
  private readonly client: ApiClient;

  constructor(client: ApiClient) {
    this.client = client;
  }

  report(postId: string, reason: ReportReason, text: string): Promise<Outcome<void>> {
    const trimmed = text.trim();

    return settle(() =>
      this.client.POST('/v1/reports', {
        body: {
          targetType: 'post',
          targetId: postId,
          reason,
          text: trimmed === '' ? null : trimmed,
        },
      }),
    );
  }
}
