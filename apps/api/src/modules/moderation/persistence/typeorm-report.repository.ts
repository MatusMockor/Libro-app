import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { ReportRepository } from '../application/report-repository.js';
import type {
  NewReport,
  OpenReport,
  OpenReports,
  ReportedContent,
  ReportResolution,
} from '../domain/report.js';
import { ReportEntity } from './report.entity.js';

const INSERT_REPORT = `
  INSERT INTO moderation.reports
    (reporter_id, target_type, target_id, target_user_id, reason, text, created_at)
  VALUES ($1, $2, $3, $4, $5, $6, clock_timestamp())
  ON CONFLICT (reporter_id, target_type, target_id) DO NOTHING
`;

const SELECT_REPORT_EXISTS = `
  SELECT EXISTS (
    SELECT 1 FROM moderation.reports
    WHERE reporter_id = $1 AND target_type = $2 AND target_id = $3
  ) AS exists
`;

const SELECT_OPEN_REPORTS = `
  SELECT id,
         reporter_id AS "reporterId",
         target_type AS "targetType",
         target_id AS "targetId",
         target_user_id AS "targetUserId",
         reason,
         text,
         created_at AS "createdAt",
         count(*) OVER (PARTITION BY target_type, target_id)::int AS "openReportsOfTarget",
         count(*) OVER ()::int AS "openReports"
  FROM moderation.reports
  WHERE resolved_at IS NULL
  ORDER BY created_at, id
  LIMIT $1
`;

const RESOLVE_ALL_OF_TARGET = `
  UPDATE moderation.reports
  SET resolved_at = clock_timestamp()
  WHERE target_type = $1 AND target_id = $2 AND resolved_at IS NULL
`;

const RESOLVE_REPORT = `
  WITH resolved AS (
    UPDATE moderation.reports
    SET resolved_at = clock_timestamp()
    WHERE id = $1 AND resolved_at IS NULL
    RETURNING id
  )
  SELECT EXISTS (SELECT 1 FROM resolved) AS resolved,
         EXISTS (SELECT 1 FROM moderation.reports WHERE id = $1) AS found
`;

const DELETE_ALL_OF_USER = `
  DELETE FROM moderation.reports WHERE reporter_id = $1 OR target_user_id = $1
`;

interface OpenReportRow extends OpenReport {
  readonly openReports: number;
}

interface ResolveOutcome {
  readonly resolved: boolean;
  readonly found: boolean;
}

function toOpenReport(row: OpenReportRow): OpenReport {
  return {
    id: row.id,
    reporterId: row.reporterId,
    targetType: row.targetType,
    targetId: row.targetId,
    targetUserId: row.targetUserId,
    reason: row.reason,
    text: row.text,
    createdAt: row.createdAt,
    openReportsOfTarget: row.openReportsOfTarget,
  };
}

@Injectable()
export class TypeOrmReportRepository implements ReportRepository {
  constructor(@InjectRepository(ReportEntity) private readonly reports: Repository<ReportEntity>) {}

  async create({
    reporterId,
    targetType,
    targetId,
    targetUserId,
    reason,
    text,
  }: NewReport): Promise<void> {
    await this.reports.query(INSERT_REPORT, [
      reporterId,
      targetType,
      targetId,
      targetUserId,
      reason,
      text,
    ]);
  }

  async exists(reporterId: string, { targetType, targetId }: ReportedContent): Promise<boolean> {
    const [{ exists }] = await this.reports.query<[{ exists: boolean }]>(SELECT_REPORT_EXISTS, [
      reporterId,
      targetType,
      targetId,
    ]);

    return exists;
  }

  async listOpen(limit: number): Promise<OpenReports> {
    const rows = await this.reports.query<OpenReportRow[]>(SELECT_OPEN_REPORTS, [limit]);

    return {
      reports: rows.map(toOpenReport),
      total: rows[0]?.openReports ?? 0,
    };
  }

  async resolveAllOf({ targetType, targetId }: ReportedContent): Promise<number> {
    const [, resolved] = await this.reports.query<[unknown[], number]>(RESOLVE_ALL_OF_TARGET, [
      targetType,
      targetId,
    ]);

    return resolved;
  }

  async resolve(reportId: string): Promise<ReportResolution> {
    const [{ resolved, found }] = await this.reports.query<[ResolveOutcome]>(RESOLVE_REPORT, [
      reportId,
    ]);
    if (resolved) {
      return 'resolved';
    }

    return found ? 'unchanged' : 'not_found';
  }

  async deleteAllOf(userId: string): Promise<void> {
    await this.reports.query(DELETE_ALL_OF_USER, [userId]);
  }
}
