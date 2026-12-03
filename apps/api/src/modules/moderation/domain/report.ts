export const REPORT_TARGET_TYPES = ['post', 'user', 'review', 'insight'] as const;

export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export const REMOVABLE_TARGET_TYPES = ['post', 'review', 'insight'] as const;

export type RemovableTargetType = (typeof REMOVABLE_TARGET_TYPES)[number];

export const REPORT_REASONS = ['spam', 'offensive', 'inappropriate', 'other'] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_TEXT_MAX_LENGTH = 500;

export const MAX_LISTED_REPORTS = 200;

export interface ReportedContent {
  readonly targetType: ReportTargetType;
  readonly targetId: string;
}

export interface ReportRequest extends ReportedContent {
  readonly reason: ReportReason;
  readonly text: string | null;
}

export interface NewReport extends ReportRequest {
  readonly reporterId: string;
  readonly targetUserId: string;
}

export interface OpenReport extends NewReport {
  readonly id: string;
  readonly createdAt: Date;
  readonly openReportsOfTarget: number;
}

export interface OpenReports {
  readonly reports: readonly OpenReport[];
  readonly total: number;
}

export type ContentRemoval = 'removed' | 'already_removed' | 'not_found';

export type ReportResolution = 'resolved' | 'unchanged' | 'not_found';
