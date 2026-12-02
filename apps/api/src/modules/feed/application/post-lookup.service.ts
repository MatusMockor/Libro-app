import { Inject, Injectable } from '@nestjs/common';
import { BLOCK_LIST, type BlockList } from '../../profiles/index.js';
import type { Post } from '../domain/post.js';
import { PostAssemblerService } from './post-assembler.service.js';
import { PostNotFoundException } from './post-not-found.exception.js';
import { POST_REPOSITORY, type PostRepository } from './post-repository.js';

@Injectable()
export class PostLookupService {
  constructor(
    @Inject(POST_REPOSITORY) private readonly posts: PostRepository,
    @Inject(BLOCK_LIST) private readonly blockList: BlockList,
    private readonly assembler: PostAssemblerService,
  ) {}

  async get(viewerId: string, postId: string): Promise<Post> {
    const hidden = await this.blockList.blockedEitherWay(viewerId);
    const stored = await this.posts.find(viewerId, postId, hidden);
    if (!stored) {
      throw new PostNotFoundException();
    }

    return this.assembler.post(viewerId, stored);
  }
}
