import { Inject, Injectable } from '@nestjs/common';
import type { ReportRequest } from '../domain/report.js';
import { CannotReportOwnContentException } from './cannot-report-own-content.exception.js';
import { REPORT_REPOSITORY, type ReportRepository } from './report-repository.js';
import { REPORT_TARGETS, type ReportTargets } from './report-targets.js';

@Injectable()
export class ReportService {
  constructor(
    @Inject(REPORT_REPOSITORY) private readonly reports: ReportRepository,
    @Inject(REPORT_TARGETS) private readonly targets: ReportTargets,
  ) {}

  async report(reporterId: string, request: ReportRequest): Promise<void> {
    if (await this.reports.exists(reporterId, request)) {
      return;
    }

    const { owners, notFound } = this.targets[request.targetType];
    const targetUserId = await owners.ownerVisibleTo(reporterId, request.targetId);
    if (targetUserId === undefined) {
      throw new notFound();
    }

    if (targetUserId === reporterId) {
      throw new CannotReportOwnContentException();
    }

    await this.reports.create({ ...request, reporterId, targetUserId });
  }
}
