import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export class WantToReadLimitReachedException extends ProblemException {
  constructor(limit: number) {
    super({
      status: HttpStatus.CONFLICT,
      code: 'want_to_read_limit_reached',
      detail: `The want to read shelf holds at most ${String(limit)} books; remove some before adding more.`,
    });
  }
}
