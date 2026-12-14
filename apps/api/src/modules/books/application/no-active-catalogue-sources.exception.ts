import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export class NoActiveCatalogueSourcesException extends ProblemException {
  constructor() {
    super({
      status: HttpStatus.SERVICE_UNAVAILABLE,
      code: 'no_active_catalogue_sources',
      detail: 'No catalogue source is configured to look up books outside the catalogue.',
    });
  }
}
