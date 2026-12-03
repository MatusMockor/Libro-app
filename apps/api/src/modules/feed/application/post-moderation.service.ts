import { Inject, Injectable } from '@nestjs/common';
import { BLOCK_LIST, type BlockList } from '../../profiles/index.js';
import type { PostModeration } from '../post-moderation.js';
import { POST_REPOSITORY, type PostRepository } from './post-repository.js';

@Injectable()
export class PostModerationService implements PostModeration {
  constructor(
    @Inject(POST_REPOSITORY) private readonly posts: PostRepository,
    @Inject(BLOCK_LIST) private readonly blockList: BlockList,
  ) {}

  async ownerVisibleTo(viewerId: string, postId: string): Promise<string | undefined> {
    const hidden = await this.blockList.blockedEitherWay(viewerId);

    return (await this.posts.find(viewerId, postId, hidden))?.authorId;
  }

  remove(postId: string): Promise<boolean> {
    return this.posts.delete(postId);
  }
}
