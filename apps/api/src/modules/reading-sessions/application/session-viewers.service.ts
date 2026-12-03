import { Inject, Injectable } from '@nestjs/common';
import {
  BLOCK_LIST,
  SOCIAL_GRAPH,
  type BlockList,
  type SocialGraph,
} from '../../profiles/index.js';
import type { SessionViewer } from '../domain/reading-group.js';

@Injectable()
export class SessionViewersService {
  constructor(
    @Inject(SOCIAL_GRAPH) private readonly socialGraph: SocialGraph,
    @Inject(BLOCK_LIST) private readonly blockList: BlockList,
  ) {}

  async of(userId: string): Promise<SessionViewer> {
    const [followeeIds, blockedIds] = await Promise.all([
      this.socialGraph.followeeIdsOf(userId),
      this.blockList.blockedEitherWay(userId),
    ]);

    return { userId, followeeIds, blockedIds };
  }
}
