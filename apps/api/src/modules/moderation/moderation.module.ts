import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  EncouragementsModule,
  INSIGHT_MODERATION,
  InsightNotFoundException,
} from '../encouragements/index.js';
import { FeedModule, POST_MODERATION, PostNotFoundException } from '../feed/index.js';
import { ProfileNotFoundException, ProfilesModule } from '../profiles/index.js';
import { REVIEW_MODERATION, ReviewNotFoundException, ReviewsModule } from '../reviews/index.js';
import type { ContentModeration } from '../../shared/content-moderation.js';
import { EraseReportsHandler } from './application/erase-reports.handler.js';
import { ProfileOwnersService } from './application/profile-owners.service.js';
import { ReportDeskService } from './application/report-desk.service.js';
import { REPORT_REPOSITORY } from './application/report-repository.js';
import {
  REMOVABLE_CONTENT,
  REPORT_TARGETS,
  type RemovableContent,
  type ReportTargets,
} from './application/report-targets.js';
import { ReportService } from './application/report.service.js';
import { ReportsController } from './http/reports.controller.js';
import { ReportEntity } from './persistence/report.entity.js';
import { TypeOrmReportRepository } from './persistence/typeorm-report.repository.js';
import { REPORT_DESK } from './report-desk.js';

const CONTENT_MODERATIONS = [POST_MODERATION, REVIEW_MODERATION, INSIGHT_MODERATION];

@Module({
  imports: [
    TypeOrmModule.forFeature([ReportEntity]),
    ProfilesModule,
    FeedModule,
    ReviewsModule,
    EncouragementsModule,
  ],
  controllers: [ReportsController],
  providers: [
    ReportService,
    ReportDeskService,
    ProfileOwnersService,
    EraseReportsHandler,
    { provide: REPORT_REPOSITORY, useClass: TypeOrmReportRepository },
    {
      provide: REMOVABLE_CONTENT,
      useFactory: (
        post: ContentModeration,
        review: ContentModeration,
        insight: ContentModeration,
      ): RemovableContent => ({ post, review, insight }),
      inject: CONTENT_MODERATIONS,
    },
    {
      provide: REPORT_TARGETS,
      useFactory: (content: RemovableContent, profiles: ProfileOwnersService): ReportTargets => ({
        post: { owners: content.post, notFound: PostNotFoundException },
        user: { owners: profiles, notFound: ProfileNotFoundException },
        review: { owners: content.review, notFound: ReviewNotFoundException },
        insight: { owners: content.insight, notFound: InsightNotFoundException },
      }),
      inject: [REMOVABLE_CONTENT, ProfileOwnersService],
    },
    { provide: REPORT_DESK, useExisting: ReportDeskService },
  ],
  exports: [REPORT_DESK],
})
export class ModerationModule {}
