import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export class ClubEventManagementForbiddenException extends ProblemException {
  constructor() {
    super({
      status: HttpStatus.FORBIDDEN,
      code: 'club_event_management_forbidden',
      detail: 'Only official Libro accounts create, edit and cancel club events.',
    });
  }
}
