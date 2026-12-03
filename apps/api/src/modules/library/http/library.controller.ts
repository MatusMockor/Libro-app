import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Put, Query } from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../../http/authentication/authenticated-user.js';
import { CurrentUser } from '../../../http/authentication/current-user.decorator.js';
import { LibraryShelvesService } from '../application/library-shelves.service.js';
import { WantToReadService } from '../application/want-to-read.service.js';
import { libraryPageQuerySchema, type LibraryPageRequest } from './library-page.request.js';
import {
  libraryPageSchema,
  toLibraryPageResponse,
  type LibraryPageResponse,
} from './library-page.response.js';
import { wantToReadParamsSchema, type WantToReadParams } from './want-to-read-params.request.js';

@ApiTags('library')
@Controller('me/library')
export class LibraryController {
  constructor(
    private readonly shelves: LibraryShelvesService,
    private readonly wantToRead: WantToReadService,
  ) {}

  @Get()
  @ApiOkResponse({
    description:
      'One shelf of your library: want_to_read newest added first, reading most recently started first, read most recently finished first with one item per book',
    standardSchema: libraryPageSchema,
  })
  async shelf(
    @CurrentUser() { id }: AuthenticatedUser,
    @Query({ schema: libraryPageQuerySchema }) { shelf, limit, offset }: LibraryPageRequest,
  ): Promise<LibraryPageResponse> {
    return toLibraryPageResponse(await this.shelves.page(id, shelf, { limit, offset }));
  }

  @Put('want-to-read/:workId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description:
      'The book is on your want to read shelf, also when it already was. An unknown book answers 404 book_not_found, a full shelf of 500 books 409 want_to_read_limit_reached',
  })
  async add(
    @CurrentUser() { id }: AuthenticatedUser,
    @Param({ schema: wantToReadParamsSchema }) { workId }: WantToReadParams,
  ): Promise<void> {
    await this.wantToRead.add(id, workId);
  }

  @Delete('want-to-read/:workId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description: 'The book is not on your want to read shelf, also when it was not before',
  })
  async remove(
    @CurrentUser() { id }: AuthenticatedUser,
    @Param({ schema: wantToReadParamsSchema }) { workId }: WantToReadParams,
  ): Promise<void> {
    await this.wantToRead.remove(id, workId);
  }
}
