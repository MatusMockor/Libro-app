export const ATTENDANCE_STATUSES = ['going', 'maybe'] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export interface AttendanceState {
  readonly cancelled: boolean;
  readonly ended: boolean;
  readonly capacity: number | null;
  readonly goingCount: number;
  readonly currentStatus: AttendanceStatus | null;
}

export type AttendanceOutcome = 'accepted' | 'unchanged' | 'cancelled' | 'ended' | 'full';

export function decideAttendance(
  { cancelled, ended, capacity, goingCount, currentStatus }: AttendanceState,
  status: AttendanceStatus,
): AttendanceOutcome {
  if (cancelled) {
    return 'cancelled';
  }

  if (ended) {
    return 'ended';
  }

  if (currentStatus === status) {
    return 'unchanged';
  }

  if (status !== 'going' || currentStatus === 'going' || capacity === null) {
    return 'accepted';
  }

  return goingCount < capacity ? 'accepted' : 'full';
}
