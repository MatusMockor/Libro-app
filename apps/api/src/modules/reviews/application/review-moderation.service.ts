import { Inject, Injectable } from '@nestjs/common';
import type { ReviewModeration } from '../review-moderation.js';
import { ReviewAudienceService } from './review-audience.service.js';
import { REVIEW_REPOSITORY, type ReviewRepository } from './review-repository.js';

@Injectable()
export class ReviewModerationService implements ReviewModeration {
  constructor(
    @Inject(REVIEW_REPOSITORY) private readonly reviews: ReviewRepository,
    private readonly audience: ReviewAudienceService,
  ) {}

  async ownerVisibleTo(viewerId: string, readingId: string): Promise<string | undefined> {
    const readerIds = await this.audience.readersVisibleTo(viewerId);

    return (await this.reviews.findVisible(readingId, readerIds))?.userId;
  }

  remove(readingId: string): Promise<boolean> {
    return this.reviews.delete(readingId);
  }
}
