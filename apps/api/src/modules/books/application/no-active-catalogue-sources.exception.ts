import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export class NoActiveCatalogueSourcesException extends ProblemException {
  constructor() {
    super({
      status: HttpStatus.SERVICE_UNAVAILABLE,
      code: 'no_active_catalogue_sources',
      detail:
        'The book is not in the catalogue and no catalogue source is configured to look it up.',
    });
  }
}
