import { Inject, Injectable } from '@nestjs/common';
import {
  MAX_LISTED_REPORTS,
  type ContentRemoval,
  type OpenReports,
  type RemovableTargetType,
  type ReportResolution,
} from '../domain/report.js';
import type { ReportDesk } from '../report-desk.js';
import { REPORT_REPOSITORY, type ReportRepository } from './report-repository.js';
import { REMOVABLE_CONTENT, type RemovableContent } from './report-targets.js';

@Injectable()
export class ReportDeskService implements ReportDesk {
  constructor(
    @Inject(REPORT_REPOSITORY) private readonly reports: ReportRepository,
    @Inject(REMOVABLE_CONTENT) private readonly content: RemovableContent,
  ) {}

  async openReports(): Promise<OpenReports> {
    const [reports, total] = await Promise.all([
      this.reports.listOpen(MAX_LISTED_REPORTS),
      this.reports.countOpen(),
    ]);

    return { reports, total };
  }

  async removeContent(targetType: RemovableTargetType, targetId: string): Promise<ContentRemoval> {
    const removed = await this.content[targetType].remove(targetId);
    const resolved = await this.reports.resolveAllOf({ targetType, targetId });
    if (removed) {
      return 'removed';
    }

    return resolved > 0 ? 'already_removed' : 'not_found';
  }

  resolve(reportId: string): Promise<ReportResolution> {
    return this.reports.resolve(reportId);
  }
}
