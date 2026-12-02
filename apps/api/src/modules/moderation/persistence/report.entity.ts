import { Check, Column, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';
import {
  REPORT_REASONS,
  REPORT_TARGET_TYPES,
  type ReportReason,
  type ReportTargetType,
} from '../domain/report.js';

const listOf = (values: readonly string[]): string =>
  values.map((value) => `'${value}'`).join(', ');

@Entity({ schema: 'moderation', name: 'reports' })
@Unique('reports_reporter_id_target_type_target_id_key', ['reporterId', 'targetType', 'targetId'])
@Index('reports_target_type_target_id_idx', ['targetType', 'targetId'])
@Index('reports_target_user_id_idx', ['targetUserId'])
@Check('reports_target_type_check', `"target_type" IN (${listOf(REPORT_TARGET_TYPES)})`)
@Check('reports_reason_check', `"reason" IN (${listOf(REPORT_REASONS)})`)
@Check('reports_text_check', 'char_length("text") BETWEEN 1 AND 500')
export class ReportEntity {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'reports_pkey' })
  id: string;

  @Column({ name: 'reporter_id', type: 'uuid' })
  reporterId: string;

  @Column({ name: 'target_type', type: 'text' })
  targetType: ReportTargetType;

  @Column({ name: 'target_id', type: 'uuid' })
  targetId: string;

  @Column({ name: 'target_user_id', type: 'uuid' })
  targetUserId: string;

  @Column({ type: 'text' })
  reason: ReportReason;

  @Column({ type: 'text', nullable: true })
  text: string | null;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'now()' })
  createdAt: Date;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;
}
