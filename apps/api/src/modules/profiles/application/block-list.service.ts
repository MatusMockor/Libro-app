import { Inject, Injectable } from '@nestjs/common';
import type { BlockList } from '../block-list.js';
import { MAX_BLOCKS } from '../domain/block.js';
import { BLOCK_REPOSITORY, type BlockRepository } from './block-repository.js';

@Injectable()
export class BlockListService implements BlockList {
  constructor(@Inject(BLOCK_REPOSITORY) private readonly blocks: BlockRepository) {}

  blockedEitherWay(userId: string): Promise<string[]> {
    return this.blocks.blockedEitherWay(userId, MAX_BLOCKS);
  }
}
