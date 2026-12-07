import { Inject, Injectable } from '@nestjs/common';
import {
  BLOCK_LIST,
  PROFILE_DIRECTORY,
  type BlockList,
  type ProfileDirectory,
} from '../../profiles/index.js';
import type { AttendanceStatus } from '../domain/attendance.js';
import type { Attendee } from '../domain/attendee.js';
import {
  lookahead,
  offsetPageOf,
  type OffsetPage,
  type OffsetPageQuery,
} from '../domain/club-event-page.js';
import { ATTENDANCE_REPOSITORY, type AttendanceRepository } from './attendance-repository.js';
import { ClubEventNotFoundException } from './club-event-not-found.exception.js';
import { CLUB_EVENT_REPOSITORY, type ClubEventRepository } from './club-event-repository.js';

@Injectable()
export class AttendeesService {
  constructor(
    @Inject(CLUB_EVENT_REPOSITORY) private readonly events: ClubEventRepository,
    @Inject(ATTENDANCE_REPOSITORY) private readonly attendances: AttendanceRepository,
    @Inject(BLOCK_LIST) private readonly blocks: BlockList,
    @Inject(PROFILE_DIRECTORY) private readonly profiles: ProfileDirectory,
  ) {}

  async page(
    viewerId: string,
    eventId: string,
    status: AttendanceStatus,
    query: OffsetPageQuery,
  ): Promise<OffsetPage<Attendee>> {
    const [exists, hiddenUserIds] = await Promise.all([
      this.events.exists(eventId),
      this.blocks.blockedEitherWay(viewerId),
    ]);
    if (!exists) {
      throw new ClubEventNotFoundException();
    }

    const found = await this.attendances.list({
      eventId,
      status,
      hiddenUserIds,
      ...lookahead(query),
    });
    const { items, nextOffset } = offsetPageOf(found, query);
    const users = await this.profiles.findSummaries(
      viewerId,
      items.map(({ userId }) => userId),
    );

    return {
      items: items.map((attendee) => ({ ...attendee, user: users.get(attendee.userId) ?? null })),
      nextOffset,
    };
  }
}
