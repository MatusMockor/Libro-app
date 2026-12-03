import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../../http/authentication/authenticated-user.js';
import { CurrentUser } from '../../../http/authentication/current-user.decorator.js';
import { SharedTreesService } from '../application/shared-trees.service.js';
import {
  readingTreePageSchema,
  readingTreeSchema,
  toReadingTreePageResponse,
  toReadingTreeResponse,
  type ReadingTreePageResponse,
  type ReadingTreeResponse,
} from './reading-tree.response.js';
import {
  sharedForestParamsSchema,
  sharedTreeParamsSchema,
  type SharedForestParams,
  type SharedTreeParams,
} from './shared-tree-params.request.js';
import { treePageQuerySchema, type TreePageRequest } from './tree-page.request.js';

@ApiTags('tree')
@Controller('profiles/:userId')
export class SharedTreesController {
  constructor(private readonly trees: SharedTreesService) {}

  @Get('forest')
  @ApiOkResponse({
    description:
      'The forest of the user, most recently finished first, for the user and the followers it is shared with; anyone else gets an empty page',
    standardSchema: readingTreePageSchema,
  })
  async forest(
    @CurrentUser() { id }: AuthenticatedUser,
    @Param({ schema: sharedForestParamsSchema }) { userId }: SharedForestParams,
    @Query({ schema: treePageQuerySchema }) page: TreePageRequest,
  ): Promise<ReadingTreePageResponse> {
    return toReadingTreePageResponse(await this.trees.forest(id, userId, page));
  }

  @Get('readings/:readingId/tree')
  @ApiOkResponse({
    description:
      'The tree of a finished reading of the user, for the user and the followers the forest is shared with; anyone else, an unknown or an unfinished reading answers 404 reading_not_found',
    standardSchema: readingTreeSchema,
  })
  async tree(
    @CurrentUser() { id }: AuthenticatedUser,
    @Param({ schema: sharedTreeParamsSchema }) { userId, readingId }: SharedTreeParams,
  ): Promise<ReadingTreeResponse> {
    return toReadingTreeResponse(await this.trees.finishedTree(id, userId, readingId));
  }
}
