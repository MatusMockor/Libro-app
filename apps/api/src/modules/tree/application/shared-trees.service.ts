import { Injectable } from '@nestjs/common';
import { ReadingNotFoundException } from '../../reading-sessions/index.js';
import {
  EMPTY_TREE_PAGE,
  type ReadingTree,
  type ReadingTreePage,
  type TreePageQuery,
} from '../domain/reading-tree.js';
import { ForestAudienceService } from './forest-audience.service.js';
import { ReadingTreesService } from './reading-trees.service.js';

@Injectable()
export class SharedTreesService {
  constructor(
    private readonly audience: ForestAudienceService,
    private readonly trees: ReadingTreesService,
  ) {}

  async forest(viewerId: string, ownerId: string, page: TreePageQuery): Promise<ReadingTreePage> {
    if (!(await this.audience.canSee(viewerId, ownerId))) {
      return EMPTY_TREE_PAGE;
    }

    return this.trees.forest(ownerId, page);
  }

  async finishedTree(viewerId: string, ownerId: string, readingId: string): Promise<ReadingTree> {
    if (!(await this.audience.canSee(viewerId, ownerId))) {
      throw new ReadingNotFoundException();
    }

    return this.trees.finishedTreeOf(ownerId, readingId);
  }
}
