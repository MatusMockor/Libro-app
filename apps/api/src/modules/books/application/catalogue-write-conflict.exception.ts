import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export class CatalogueWriteConflictException extends ProblemException {
  constructor() {
    super({
      status: HttpStatus.CONFLICT,
      code: 'catalogue_write_conflict',
      detail: 'An edition of this book was added to the catalogue at the same time. Try again.',
    });
  }
}
