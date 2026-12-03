import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export class BlockLimitReachedException extends ProblemException {
  constructor(limit: number) {
    super({
      status: HttpStatus.CONFLICT,
      code: 'block_limit_reached',
      detail: `A profile can block at most ${String(limit)} profiles; unblock some before blocking more.`,
    });
  }
}
