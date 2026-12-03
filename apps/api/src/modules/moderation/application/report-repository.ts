import type {
  NewReport,
  OpenReports,
  ReportedContent,
  ReportResolution,
} from '../domain/report.js';

export const REPORT_REPOSITORY = Symbol('REPORT_REPOSITORY');

export interface ReportRepository {
  create(report: NewReport): Promise<void>;
  exists(reporterId: string, content: ReportedContent): Promise<boolean>;
  listOpen(limit: number): Promise<OpenReports>;
  resolveAllOf(content: ReportedContent): Promise<number>;
  resolve(reportId: string): Promise<ReportResolution>;
  deleteAllOf(userId: string): Promise<void>;
}
