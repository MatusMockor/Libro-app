import { Inject, Injectable } from '@nestjs/common';
import type { InsightModeration } from '../insight-moderation.js';
import { INSIGHT_REPOSITORY, type InsightRepository } from './insight-repository.js';

@Injectable()
export class InsightModerationService implements InsightModeration {
  constructor(@Inject(INSIGHT_REPOSITORY) private readonly insights: InsightRepository) {}

  ownerVisibleTo(viewerId: string, insightId: string): Promise<string | undefined> {
    return this.insights.findAuthorVisibleTo(viewerId, insightId);
  }

  remove(insightId: string): Promise<boolean> {
    return this.insights.delete(insightId);
  }
}
