import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export class ClubEventCancelledException extends ProblemException {
  constructor() {
    super({
      status: HttpStatus.CONFLICT,
      code: 'club_event_cancelled',
      detail: 'The club event was cancelled.',
    });
  }
}
