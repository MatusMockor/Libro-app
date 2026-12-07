import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export class ClubEventFullException extends ProblemException {
  constructor() {
    super({
      status: HttpStatus.CONFLICT,
      code: 'club_event_full',
      detail: 'The club event is full; you can still answer maybe.',
    });
  }
}
