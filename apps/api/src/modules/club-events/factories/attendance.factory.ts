import { setSeederFactory, type FactoryCallback } from 'typeorm-extension';
import type { AttendanceStatus } from '../domain/attendance.js';
import { AttendanceEntity } from '../persistence/attendance.entity.js';

export interface AttendanceFactoryMeta {
  eventId?: string;
  userId?: string;
  status?: AttendanceStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

const FIRST_SERIAL = 1;

const SYNTHETIC_ID_DIGITS = 12;

export function createAttendanceFactory(): FactoryCallback<
  AttendanceEntity,
  AttendanceFactoryMeta
> {
  let serial = FIRST_SERIAL;

  return (meta) => {
    const current = serial++;

    return Object.assign(new AttendanceEntity(), {
      eventId: syntheticId('9402', current),
      userId: syntheticId('9403', current),
      status: 'going',
      ...meta,
    });
  };
}

export default setSeederFactory(AttendanceEntity, createAttendanceFactory());

function syntheticId(group: string, serial: number): string {
  return `00000000-0000-4000-${group}-${String(serial).padStart(SYNTHETIC_ID_DIGITS, '0')}`;
}
