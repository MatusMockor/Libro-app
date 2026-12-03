import { HttpStatus } from '@nestjs/common';
import { ProblemException } from '../../../http/problem-details/problem.exception.js';

export class InvalidPasswordResetTokenException extends ProblemException {
  constructor() {
    super({
      status: HttpStatus.BAD_REQUEST,
      code: 'invalid_password_reset_token',
      detail: 'The password reset link is invalid, expired or already used. Request a new one.',
    });
  }
}
