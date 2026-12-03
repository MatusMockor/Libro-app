import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiAcceptedResponse, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../../../http/authentication/public.decorator.js';
import { PasswordResetService } from '../application/password-reset.service.js';
import {
  passwordResetConfirmationSchema,
  passwordResetRequestSchema,
  type PasswordResetConfirmation,
  type PasswordResetRequest,
} from './password-reset.request.js';

@ApiTags('auth')
@Controller('auth/password-reset')
export class PasswordResetController {
  constructor(private readonly passwordResets: PasswordResetService) {}

  @Post()
  @Public()
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({
    description:
      'Accepted whether or not an account has the email. If one has, a link to set a new password, valid for 1 hour, is emailed to it and earlier links stop working. Too many attempts answer 429 too_many_requests',
  })
  async request(
    @Body({ schema: passwordResetRequestSchema }) { email }: PasswordResetRequest,
  ): Promise<void> {
    await this.passwordResets.request(email);
  }

  @Post('confirm')
  @Public()
  @UseGuards(ThrottlerGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description:
      'The new password is set and every sign-in of the account is ended; access tokens already issued stay valid until they expire (at most 15 minutes). An unknown, expired or used token answers 400 invalid_password_reset_token, too many attempts 429 too_many_requests',
  })
  async confirm(
    @Body({ schema: passwordResetConfirmationSchema })
    { token, password }: PasswordResetConfirmation,
  ): Promise<void> {
    await this.passwordResets.confirm(token, password);
  }
}
