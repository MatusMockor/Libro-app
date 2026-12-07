import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../../http/authentication/authenticated-user.js';
import { CurrentUser } from '../../../http/authentication/current-user.decorator.js';
import { ClubEventLookupService } from '../application/club-event-lookup.service.js';
import { ManageClubEventsService } from '../application/manage-club-events.service.js';
import { clubEventPageQuerySchema, type ClubEventPageRequest } from './club-event-page.request.js';
import { clubEventParamsSchema, type ClubEventParams } from './club-event-params.request.js';
import {
  clubEventPageSchema,
  clubEventSchema,
  toClubEventPageResponse,
  toClubEventResponse,
  type ClubEventPageResponse,
  type ClubEventResponse,
} from './club-event.response.js';
import {
  createClubEventSchema,
  toClubEventDetails,
  type CreateClubEventRequest,
} from './create-club-event.request.js';
import {
  toClubEventChanges,
  updateClubEventSchema,
  type UpdateClubEventRequest,
} from './update-club-event.request.js';

const MANAGERS_ONLY =
  'Official Libro accounts only, anyone else gets 403 club_event_management_forbidden';

@ApiTags('club-events')
@Controller('club-events')
export class ClubEventsController {
  constructor(
    private readonly lookup: ClubEventLookupService,
    private readonly management: ManageClubEventsService,
  ) {}

  @Get()
  @ApiOkResponse({
    description:
      'Libro Club events: upcoming soonest first (the first one is the Home announcement), or past most recent first',
    standardSchema: clubEventPageSchema,
  })
  async list(
    @CurrentUser() { id }: AuthenticatedUser,
    @Query({ schema: clubEventPageQuerySchema }) { when, limit, offset }: ClubEventPageRequest,
  ): Promise<ClubEventPageResponse> {
    return toClubEventPageResponse(await this.lookup.page(id, when, { limit, offset }));
  }

  @Get(':eventId')
  @ApiOkResponse({
    description: 'The club event; an unknown one answers 404 club_event_not_found',
    standardSchema: clubEventSchema,
  })
  async find(
    @CurrentUser() { id }: AuthenticatedUser,
    @Param({ schema: clubEventParamsSchema }) { eventId }: ClubEventParams,
  ): Promise<ClubEventResponse> {
    return toClubEventResponse(await this.lookup.find(id, eventId));
  }

  @Post()
  @ApiCreatedResponse({
    description: `Creates a club event. ${MANAGERS_ONLY}; an unknown book answers 404 book_not_found, a photo that is not one of yours 404 media_not_found`,
    standardSchema: clubEventSchema,
  })
  async create(
    @CurrentUser() { id }: AuthenticatedUser,
    @Body({ schema: createClubEventSchema }) body: CreateClubEventRequest,
  ): Promise<ClubEventResponse> {
    return toClubEventResponse(await this.management.create(id, toClubEventDetails(body)));
  }

  @Patch(':eventId')
  @ApiOkResponse({
    description: `Changes the fields present. ${MANAGERS_ONLY}; a cancelled event answers 409 club_event_cancelled`,
    standardSchema: clubEventSchema,
  })
  async update(
    @CurrentUser() { id }: AuthenticatedUser,
    @Param({ schema: clubEventParamsSchema }) { eventId }: ClubEventParams,
    @Body({ schema: updateClubEventSchema }) body: UpdateClubEventRequest,
  ): Promise<ClubEventResponse> {
    return toClubEventResponse(await this.management.update(id, eventId, toClubEventChanges(body)));
  }

  @Post(':eventId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    description: `Cancels the club event, also when it already was. ${MANAGERS_ONLY}`,
    standardSchema: clubEventSchema,
  })
  async cancel(
    @CurrentUser() { id }: AuthenticatedUser,
    @Param({ schema: clubEventParamsSchema }) { eventId }: ClubEventParams,
  ): Promise<ClubEventResponse> {
    return toClubEventResponse(await this.management.cancel(id, eventId));
  }
}
