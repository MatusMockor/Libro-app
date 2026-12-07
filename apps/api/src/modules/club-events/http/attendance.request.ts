import { z } from 'zod';
import { ATTENDANCE_STATUSES } from '../domain/attendance.js';

export const attendanceSchema = z
  .object({
    status: z.enum(ATTENDANCE_STATUSES).meta({ description: 'going or maybe' }),
  })
  .meta({ id: 'ClubEventAttendance' });

export type AttendanceRequest = z.infer<typeof attendanceSchema>;
