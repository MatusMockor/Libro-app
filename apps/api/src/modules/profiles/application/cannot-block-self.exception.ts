import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export class CannotBlockSelfException extends ProblemException {
  constructor() {
    super({
      status: HttpStatus.CONFLICT,
      code: 'cannot_block_self',
      detail: 'A profile cannot block itself.',
    });
  }
}
