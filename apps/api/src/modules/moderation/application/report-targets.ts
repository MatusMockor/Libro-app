import type { ContentModeration } from '../../../shared/content-moderation.js';
import type { RemovableTargetType, ReportTargetType } from '../domain/report.js';

export const REPORT_TARGETS = Symbol('REPORT_TARGETS');

export const REMOVABLE_CONTENT = Symbol('REMOVABLE_CONTENT');

export interface ReportTarget {
  readonly owners: Pick<ContentModeration, 'ownerVisibleTo'>;
  readonly notFound: new () => Error;
}

export type ReportTargets = Readonly<Record<ReportTargetType, ReportTarget>>;

export type RemovableContent = Readonly<Record<RemovableTargetType, ContentModeration>>;
