import { Inject, Injectable } from '@nestjs/common';
import { OnDomainEvent } from '../../../events/on-domain-event.decorator.js';
import { UserDeleted } from '../../auth/index.js';
import { WANT_TO_READ_REPOSITORY, type WantToReadRepository } from './want-to-read-repository.js';

@Injectable()
export class EraseLibraryHandler {
  constructor(@Inject(WANT_TO_READ_REPOSITORY) private readonly wanted: WantToReadRepository) {}

  @OnDomainEvent(UserDeleted)
  async onUserDeleted({ payload }: UserDeleted): Promise<void> {
    await this.wanted.deleteAllOf(payload.userId);
  }
}
