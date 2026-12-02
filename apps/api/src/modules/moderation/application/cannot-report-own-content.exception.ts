import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export class CannotReportOwnContentException extends ProblemException {
  constructor() {
    super({
      status: HttpStatus.CONFLICT,
      code: 'cannot_report_own_content',
      detail: 'You cannot report your own content or profile.',
    });
  }
}
