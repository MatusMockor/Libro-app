import { Inject, Injectable } from '@nestjs/common';
import { distinctIdBatch } from '../../../shared/id-batch.js';
import { MAX_MEDIA_REFERENCE_CHECKS_PER_CALL, type MediaReferences } from '../../media/index.js';
import { REVIEW_REPOSITORY, type ReviewRepository } from './review-repository.js';

@Injectable()
export class ReviewMediaReferencesService implements MediaReferences {
  constructor(@Inject(REVIEW_REPOSITORY) private readonly repository: ReviewRepository) {}

  async referencedMedia(mediaIds: readonly string[]): Promise<ReadonlySet<string>> {
    const distinct = distinctIdBatch(mediaIds, MAX_MEDIA_REFERENCE_CHECKS_PER_CALL);
    if (distinct.length === 0) {
      return new Set();
    }

    return new Set(await this.repository.referencedMediaIds(distinct));
  }
}
