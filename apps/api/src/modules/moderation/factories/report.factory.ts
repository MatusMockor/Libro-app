import { setSeederFactory, type FactoryCallback } from 'typeorm-extension';
import type { ReportReason, ReportTargetType } from '../domain/report.js';
import { ReportEntity } from '../persistence/report.entity.js';

export interface ReportFactoryMeta {
  reporterId?: string;
  targetType?: ReportTargetType;
  targetId?: string;
  targetUserId?: string;
  reason?: ReportReason;
  text?: string | null;
  createdAt?: Date;
  resolvedAt?: Date | null;
}

const FIRST_SERIAL = 1;

const SYNTHETIC_ID_DIGITS = 12;

export function createReportFactory(): FactoryCallback<ReportEntity, ReportFactoryMeta> {
  let serial = FIRST_SERIAL;

  return (meta) => {
    const current = serial++;
    const targetUserId = meta?.targetUserId ?? syntheticId('9102', current);

    return Object.assign(new ReportEntity(), {
      reporterId: syntheticId('9101', current),
      targetType: 'user',
      targetId: targetUserId,
      targetUserId,
      reason: 'spam',
      text: null,
      resolvedAt: null,
      ...meta,
    });
  };
}

export default setSeederFactory(ReportEntity, createReportFactory());

function syntheticId(group: string, serial: number): string {
  return `00000000-0000-4000-${group}-${String(serial).padStart(SYNTHETIC_ID_DIGITS, '0')}`;
}
