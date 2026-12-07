import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedUser } from '../../../http/authentication/authenticated-user.js';
import { CurrentUser } from '../../../http/authentication/current-user.decorator.js';
import { AttendanceService } from '../application/attendance.service.js';
import { AttendeesService } from '../application/attendees.service.js';
import { attendanceSchema, type AttendanceRequest } from './attendance.request.js';
import {
  attendeePageSchema,
  toAttendeePageResponse,
  type AttendeePageResponse,
} from './attendee.response.js';
import { attendeePageQuerySchema, type AttendeePageRequest } from './club-event-page.request.js';
import { clubEventParamsSchema, type ClubEventParams } from './club-event-params.request.js';

@ApiTags('club-events')
@Controller('club-events/:eventId')
export class ClubEventAttendanceController {
  constructor(
    private readonly attendance: AttendanceService,
    private readonly attendees: AttendeesService,
  ) {}

  @Put('attendance')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description:
      'You go or maybe go, also when you already answered the same. A cancelled event answers 409 club_event_cancelled, an ended one 409 club_event_ended, going to a full one 409 club_event_full',
  })
  async respond(
    @CurrentUser() { id }: AuthenticatedUser,
    @Param({ schema: clubEventParamsSchema }) { eventId }: ClubEventParams,
    @Body({ schema: attendanceSchema }) { status }: AttendanceRequest,
  ): Promise<void> {
    await this.attendance.respond(id, eventId, status);
  }

  @Delete('attendance')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'You have no answer, also when you had none before' })
  async withdraw(
    @CurrentUser() { id }: AuthenticatedUser,
    @Param({ schema: clubEventParamsSchema }) { eventId }: ClubEventParams,
  ): Promise<void> {
    await this.attendance.withdraw(id, eventId);
  }

  @Get('attendees')
  @ApiOkResponse({
    description:
      'The readers going (or maybe going), most recent answer first; an unknown event answers 404 club_event_not_found',
    standardSchema: attendeePageSchema,
  })
  async list(
    @CurrentUser() { id }: AuthenticatedUser,
    @Param({ schema: clubEventParamsSchema }) { eventId }: ClubEventParams,
    @Query({ schema: attendeePageQuerySchema }) { status, limit, offset }: AttendeePageRequest,
  ): Promise<AttendeePageResponse> {
    return toAttendeePageResponse(
      await this.attendees.page(id, eventId, status, { limit, offset }),
    );
  }
}
