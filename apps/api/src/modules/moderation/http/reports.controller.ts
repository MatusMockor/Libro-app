import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { AuthenticatedUser } from '../../../http/authentication/authenticated-user.js';
import { CurrentUser } from '../../../http/authentication/current-user.decorator.js';
import { ReportService } from '../application/report.service.js';
import { blankToNull } from '../domain/report-text.js';
import { createReportSchema, type CreateReportRequest } from './create-report.request.js';

@ApiTags('moderation')
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(ThrottlerGuard)
  @ApiNoContentResponse({
    description:
      'The report is stored for the Libro team, also when you already reported the same content. Content you cannot see answers like unknown content: 404 post_not_found, profile_not_found, review_not_found or insight_not_found; your own content or profile 409 cannot_report_own_content, too many reports 429 too_many_requests',
  })
  async report(
    @CurrentUser() { id }: AuthenticatedUser,
    @Body({ schema: createReportSchema })
    { targetType, targetId, reason, text }: CreateReportRequest,
  ): Promise<void> {
    await this.reports.report(id, { targetType, targetId, reason, text: blankToNull(text) });
  }
}
