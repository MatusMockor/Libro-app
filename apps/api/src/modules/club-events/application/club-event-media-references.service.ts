import { Inject, Injectable } from '@nestjs/common';
import { distinctIdBatch } from '../../../shared/id-batch.js';
import { MAX_MEDIA_REFERENCE_CHECKS_PER_CALL, type MediaReferences } from '../../media/index.js';
import { CLUB_EVENT_REPOSITORY, type ClubEventRepository } from './club-event-repository.js';

@Injectable()
export class ClubEventMediaReferencesService implements MediaReferences {
  constructor(@Inject(CLUB_EVENT_REPOSITORY) private readonly repository: ClubEventRepository) {}

  async referencedMedia(mediaIds: readonly string[]): Promise<ReadonlySet<string>> {
    const distinct = distinctIdBatch(mediaIds, MAX_MEDIA_REFERENCE_CHECKS_PER_CALL);
    if (distinct.length === 0) {
      return new Set();
    }

    return new Set(await this.repository.referencedMediaIds(distinct));
  }
}
