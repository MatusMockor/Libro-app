import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BooksModule } from '../books/index.js';
import { MediaModule } from '../media/index.js';
import { ProfilesModule } from '../profiles/index.js';
import { ATTENDANCE_REPOSITORY } from './application/attendance-repository.js';
import { AttendanceService } from './application/attendance.service.js';
import { AttendeesService } from './application/attendees.service.js';
import { ClubEventAssemblerService } from './application/club-event-assembler.service.js';
import { ClubEventInputsService } from './application/club-event-inputs.service.js';
import { ClubEventLookupService } from './application/club-event-lookup.service.js';
import { ClubEventManagersService } from './application/club-event-managers.service.js';
import { CLUB_EVENT_REPOSITORY } from './application/club-event-repository.js';
import { EraseClubEventsHandler } from './application/erase-club-events.handler.js';
import { ManageClubEventsService } from './application/manage-club-events.service.js';
import { ClubEventAttendanceController } from './http/club-event-attendance.controller.js';
import { ClubEventsController } from './http/club-events.controller.js';
import { AttendanceEntity } from './persistence/attendance.entity.js';
import { ClubEventEntity } from './persistence/club-event.entity.js';
import { TypeOrmAttendanceRepository } from './persistence/typeorm-attendance.repository.js';
import { TypeOrmClubEventRepository } from './persistence/typeorm-club-event.repository.js';
import { ClubEventMediaReferencesService } from './application/club-event-media-references.service.js';
import { CLUB_EVENT_MEDIA_REFERENCES } from './club-event-media-references.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([ClubEventEntity, AttendanceEntity]),
    ProfilesModule,
    BooksModule,
    MediaModule,
  ],
  controllers: [ClubEventsController, ClubEventAttendanceController],
  providers: [
    ClubEventMediaReferencesService,
    { provide: CLUB_EVENT_MEDIA_REFERENCES, useExisting: ClubEventMediaReferencesService },
    ClubEventManagersService,
    ClubEventInputsService,
    ClubEventAssemblerService,
    ClubEventLookupService,
    ManageClubEventsService,
    AttendanceService,
    AttendeesService,
    EraseClubEventsHandler,
    { provide: CLUB_EVENT_REPOSITORY, useClass: TypeOrmClubEventRepository },
    { provide: ATTENDANCE_REPOSITORY, useClass: TypeOrmAttendanceRepository },
  ],
  exports: [CLUB_EVENT_MEDIA_REFERENCES],
})
export class ClubEventsModule {}
