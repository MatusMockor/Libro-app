import { Inject, Injectable } from '@nestjs/common';
import { OnDomainEvent } from '../../../events/on-domain-event.decorator.js';
import { ReadingStarted } from '../../reading-sessions/index.js';
import { WANT_TO_READ_REPOSITORY, type WantToReadRepository } from './want-to-read-repository.js';

@Injectable()
export class RemoveStartedBookHandler {
  constructor(@Inject(WANT_TO_READ_REPOSITORY) private readonly wanted: WantToReadRepository) {}

  @OnDomainEvent(ReadingStarted)
  async onReadingStarted({ payload }: ReadingStarted): Promise<void> {
    await this.wanted.remove(payload.userId, payload.workId);
  }
}
