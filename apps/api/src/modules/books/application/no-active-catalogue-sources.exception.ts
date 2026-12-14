import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export const NO_SOURCE_TO_LOOK_UP_BOOK =
  'The book is not in the catalogue and no catalogue source is configured to look it up.';
export const NO_SOURCE_TO_SEARCH_BOOKS =
  'No catalogue source is configured to search for books outside the catalogue.';

export class NoActiveCatalogueSourcesException extends ProblemException {
  constructor(detail: string = NO_SOURCE_TO_LOOK_UP_BOOK) {
    super({
      status: HttpStatus.SERVICE_UNAVAILABLE,
      code: 'no_active_catalogue_sources',
      detail,
    });
  }
}
