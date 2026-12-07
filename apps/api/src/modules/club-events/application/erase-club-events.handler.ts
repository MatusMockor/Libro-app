import { Inject, Injectable } from '@nestjs/common';
import { OnDomainEvent } from '../../../events/on-domain-event.decorator.js';
import { UserDeleted } from '../../auth/index.js';
import { CLUB_EVENT_REPOSITORY, type ClubEventRepository } from './club-event-repository.js';

@Injectable()
export class EraseClubEventsHandler {
  constructor(@Inject(CLUB_EVENT_REPOSITORY) private readonly events: ClubEventRepository) {}

  @OnDomainEvent(UserDeleted)
  async onUserDeleted({ payload }: UserDeleted): Promise<void> {
    await this.events.deleteAllOf(payload.userId);
  }
}
