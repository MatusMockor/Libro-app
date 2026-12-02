import { Inject, Injectable, Logger } from '@nestjs/common';
import { EMAIL_SENDER, type EmailSender } from '../../../email/email-sender.js';
import { PASSWORD_RESET_TOKEN_LIFETIME_SECONDS } from '../domain/password-reset-token.js';
import { DEFAULT_EMAIL_LOCALE, PASSWORD_RESET_EMAILS } from '../emails/password-reset.email.js';
import { PasswordResetLinks } from './password-reset-links.js';
import { TASK_SCHEDULER, type TaskScheduler } from './task-scheduler.js';

const SECONDS_PER_MINUTE = 60;

const LOGGED_ERROR_FIELDS = ['code', 'responseCode', 'command'] as const;

function describeFailure(error: unknown): string {
  if (typeof error !== 'object' || error === null) {
    return '';
  }

  const fields = LOGGED_ERROR_FIELDS.flatMap((field) => {
    const value: unknown = Reflect.get(error, field);

    return typeof value === 'string' || typeof value === 'number'
      ? [`${field}=${String(value)}`]
      : [];
  });

  return fields.length === 0 ? '' : ` (${fields.join(' ')})`;
}

@Injectable()
export class PasswordResetMailer {
  private readonly logger = new Logger(PasswordResetMailer.name);

  constructor(
    @Inject(EMAIL_SENDER) private readonly sender: EmailSender,
    @Inject(TASK_SCHEDULER) private readonly scheduler: TaskScheduler,
    private readonly links: PasswordResetLinks,
  ) {}

  scheduleFor(email: string, token: string): void {
    this.scheduler.schedule(0, () => this.send(email, token));
  }

  private async send(email: string, token: string): Promise<void> {
    const content = PASSWORD_RESET_EMAILS[DEFAULT_EMAIL_LOCALE]({
      link: this.links.linkFor(token),
      validForMinutes: PASSWORD_RESET_TOKEN_LIFETIME_SECONDS / SECONDS_PER_MINUTE,
    });

    try {
      await this.sender.send({ to: email, ...content });
    } catch (error) {
      this.logger.warn(`Password reset email could not be sent${describeFailure(error)}`);
    }
  }
}
