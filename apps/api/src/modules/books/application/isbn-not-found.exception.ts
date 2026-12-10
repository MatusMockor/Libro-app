import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export class IsbnNotFoundException extends ProblemException {
  constructor(isbn13: string) {
    super({
      status: HttpStatus.NOT_FOUND,
      code: 'book_not_found',
      detail: `No book with ISBN ${isbn13} is in the catalogue or its sources.`,
    });
  }
}
