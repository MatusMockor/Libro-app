import { Inject, Injectable } from '@nestjs/common';
import { SOCIAL_GRAPH, type SocialGraph } from '../../profiles/index.js';
import { FOREST_SHARING, type ForestSharing } from '../../reading-sessions/index.js';

@Injectable()
export class ForestAudienceService {
  constructor(
    @Inject(SOCIAL_GRAPH) private readonly graph: SocialGraph,
    @Inject(FOREST_SHARING) private readonly sharing: ForestSharing,
  ) {}

  async canSee(viewerId: string, ownerId: string): Promise<boolean> {
    if (viewerId === ownerId) {
      return true;
    }

    const [following, shared] = await Promise.all([
      this.graph.isFollowing(viewerId, ownerId),
      this.sharing.sharesForestWithFollowers(ownerId),
    ]);

    return following && shared;
  }
}
