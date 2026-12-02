import type {
  ContentRemoval,
  OpenReport,
  RemovableTargetType,
  ReportResolution,
} from './domain/report.js';

export const REPORT_DESK = Symbol('REPORT_DESK');

export interface ReportDesk {
  openReports(): Promise<OpenReport[]>;
  removeContent(targetType: RemovableTargetType, targetId: string): Promise<ContentRemoval>;
  resolve(reportId: string): Promise<ReportResolution>;
}
