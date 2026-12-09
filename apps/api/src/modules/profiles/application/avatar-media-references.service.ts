import { Inject, Injectable } from '@nestjs/common';
import { distinctIdBatch } from '../../../shared/id-batch.js';
import { MAX_MEDIA_REFERENCE_CHECKS_PER_CALL, type MediaReferences } from '../../media/index.js';
import { PROFILE_REPOSITORY, type ProfileRepository } from './profile-repository.js';

@Injectable()
export class AvatarMediaReferencesService implements MediaReferences {
  constructor(@Inject(PROFILE_REPOSITORY) private readonly repository: ProfileRepository) {}

  async referencedMedia(mediaIds: readonly string[]): Promise<ReadonlySet<string>> {
    const distinct = distinctIdBatch(mediaIds, MAX_MEDIA_REFERENCE_CHECKS_PER_CALL);
    if (distinct.length === 0) {
      return new Set();
    }

    return new Set(await this.repository.referencedMediaIds(distinct));
  }
}
