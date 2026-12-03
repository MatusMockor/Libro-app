import { Inject, Injectable } from '@nestjs/common';
import { BLOCK_LIST, type BlockList } from '../../profiles/index.js';
import { LIKE_REPOSITORY, type LikeRepository } from './like-repository.js';
import { ensurePostExists } from './ensure-post-exists.js';

@Injectable()
export class LikeService {
  constructor(
    @Inject(LIKE_REPOSITORY) private readonly likes: LikeRepository,
    @Inject(BLOCK_LIST) private readonly blockList: BlockList,
  ) {}

  async like(userId: string, postId: string): Promise<void> {
    const hidden = await this.blockList.blockedEitherWay(userId);
    ensurePostExists(await this.likes.like(postId, userId, hidden));
  }

  async unlike(userId: string, postId: string): Promise<void> {
    ensurePostExists(await this.likes.unlike(postId, userId));
  }
}
