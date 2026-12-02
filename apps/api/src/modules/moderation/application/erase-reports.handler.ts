import { Inject, Injectable } from '@nestjs/common';
import { OnDomainEvent } from '../../../events/on-domain-event.decorator.js';
import { UserDeleted } from '../../auth/index.js';
import { REPORT_REPOSITORY, type ReportRepository } from './report-repository.js';

@Injectable()
export class EraseReportsHandler {
  constructor(@Inject(REPORT_REPOSITORY) private readonly reports: ReportRepository) {}

  @OnDomainEvent(UserDeleted)
  async onUserDeleted({ payload }: UserDeleted): Promise<void> {
    await this.reports.deleteAllOf(payload.userId);
  }
}
