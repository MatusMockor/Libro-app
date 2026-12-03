import { Logger } from '@nestjs/common';
import type { EmailMessage, EmailSender } from './email-sender.js';

export class LogEmailSender implements EmailSender {
  private readonly logger = new Logger(LogEmailSender.name);

  send({ to, subject, text }: EmailMessage): Promise<void> {
    this.logger.log(`Email to ${to}: ${subject}\n${text}`);

    return Promise.resolve();
  }
}
