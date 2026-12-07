import { Inject, Injectable } from '@nestjs/common';
import type { AttendanceStatus } from '../domain/attendance.js';
import { ATTENDANCE_REPOSITORY, type AttendanceRepository } from './attendance-repository.js';
import { ClubEventCancelledException } from './club-event-cancelled.exception.js';
import { ClubEventEndedException } from './club-event-ended.exception.js';
import { ClubEventFullException } from './club-event-full.exception.js';
import { ClubEventNotFoundException } from './club-event-not-found.exception.js';

@Injectable()
export class AttendanceService {
  constructor(@Inject(ATTENDANCE_REPOSITORY) private readonly attendances: AttendanceRepository) {}

  async respond(userId: string, eventId: string, status: AttendanceStatus): Promise<void> {
    const outcome = await this.attendances.respond(eventId, userId, status);
    if (outcome === 'not_found') {
      throw new ClubEventNotFoundException();
    }

    if (outcome === 'cancelled') {
      throw new ClubEventCancelledException();
    }

    if (outcome === 'ended') {
      throw new ClubEventEndedException();
    }

    if (outcome === 'full') {
      throw new ClubEventFullException();
    }
  }

  withdraw(userId: string, eventId: string): Promise<void> {
    return this.attendances.withdraw(eventId, userId);
  }
}
