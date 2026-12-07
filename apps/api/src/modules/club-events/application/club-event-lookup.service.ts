import { Inject, Injectable } from '@nestjs/common';
import type { ClubEventTime, OffsetPage, OffsetPageQuery } from '../domain/club-event-page.js';
import { lookahead, offsetPageOf } from '../domain/club-event-page.js';
import type { ClubEvent } from '../domain/club-event.js';
import { ClubEventAssemblerService } from './club-event-assembler.service.js';
import { ClubEventNotFoundException } from './club-event-not-found.exception.js';
import { CLUB_EVENT_REPOSITORY, type ClubEventRepository } from './club-event-repository.js';

@Injectable()
export class ClubEventLookupService {
  constructor(
    @Inject(CLUB_EVENT_REPOSITORY) private readonly events: ClubEventRepository,
    private readonly assembler: ClubEventAssemblerService,
  ) {}

  async find(viewerId: string, eventId: string): Promise<ClubEvent> {
    const stored = await this.events.find(viewerId, eventId);
    if (!stored) {
      throw new ClubEventNotFoundException();
    }

    return this.assembler.event(viewerId, stored);
  }

  async page(
    viewerId: string,
    when: ClubEventTime,
    query: OffsetPageQuery,
  ): Promise<OffsetPage<ClubEvent>> {
    const found = await this.events.list(viewerId, when, lookahead(query));
    const { items, nextOffset } = offsetPageOf(found, query);

    return { items: await this.assembler.events(viewerId, items), nextOffset };
  }
}
