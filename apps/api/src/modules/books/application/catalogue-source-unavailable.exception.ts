import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

const RETRY_AFTER_SECONDS = 60;

export class CatalogueSourceUnavailableException extends ProblemException {
  constructor() {
    super({
      status: HttpStatus.SERVICE_UNAVAILABLE,
      code: 'catalogue_source_unavailable',
      detail: 'The book catalogue sources cannot be reached right now; try again later.',
      headers: { 'Retry-After': String(RETRY_AFTER_SECONDS) },
    });
  }
}
