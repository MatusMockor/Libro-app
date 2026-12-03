import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Put, Query } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../../http/authentication/authenticated-user.js';
import { CurrentUser } from '../../../http/authentication/current-user.decorator.js';
import { BlockService } from '../application/block.service.js';
import { ProfileListsService } from '../application/profile-lists.service.js';
import { profilePageQuerySchema, type ProfilePageQuery } from './profile-page.request.js';
import { profileParamsSchema, type ProfileParams } from './profile-params.request.js';
import {
  profileSummaryPageSchema,
  toProfileSummaryPageResponse,
  type ProfileSummaryPageResponse,
} from './profile.response.js';

@ApiTags('profiles')
@Controller()
export class BlocksController {
  constructor(
    private readonly blocks: BlockService,
    private readonly lists: ProfileListsService,
  ) {}

  @Put('profiles/:userId/block')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description:
      'You block the user, also when you already did: follows in both directions are removed and neither of you can follow the other, see the other one in feeds, live sessions or search. Your own profile answers 409 cannot_block_self, an unknown user 404 profile_not_found, blocking 1000 profiles already 409 block_limit_reached',
  })
  async block(
    @CurrentUser() { id }: AuthenticatedUser,
    @Param({ schema: profileParamsSchema }) { userId }: ProfileParams,
  ): Promise<void> {
    await this.blocks.block(id, userId);
  }

  @Delete('profiles/:userId/block')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description:
      'You no longer block the user, also when you did not. Follows removed by the block stay removed. Your own profile answers 409 cannot_block_self, an unknown user 404 profile_not_found',
  })
  async unblock(
    @CurrentUser() { id }: AuthenticatedUser,
    @Param({ schema: profileParamsSchema }) { userId }: ProfileParams,
  ): Promise<void> {
    await this.blocks.unblock(id, userId);
  }

  @Get('me/blocks')
  @ApiOkResponse({
    description: 'The profiles you block, most recent block first',
    standardSchema: profileSummaryPageSchema,
  })
  async blocked(
    @CurrentUser() { id }: AuthenticatedUser,
    @Query({ schema: profilePageQuerySchema }) page: ProfilePageQuery,
  ): Promise<ProfileSummaryPageResponse> {
    return toProfileSummaryPageResponse(await this.lists.blocked(id, page));
  }
}
