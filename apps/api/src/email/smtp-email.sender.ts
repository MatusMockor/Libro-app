import { createTransport, type Transporter } from 'nodemailer';
import type { EmailMessage, EmailSender } from './email-sender.js';

export const EMAIL_SENDER_NAME = 'read more';

export interface SmtpOptions {
  readonly host: string;
  readonly port: number;
  readonly secure: boolean;
  readonly allowInsecure: boolean;
  readonly user: string | undefined;
  readonly password: string | undefined;
  readonly from: string;
}

export class SmtpEmailSender implements EmailSender {
  private readonly transport: Transporter;

  constructor(private readonly options: SmtpOptions) {
    this.transport = createTransport({
      host: options.host,
      port: options.port,
      secure: options.secure,
      requireTLS: !options.secure && !options.allowInsecure,
      auth: options.user === undefined ? undefined : { user: options.user, pass: options.password },
    });
  }

  async send({ to, subject, text, html }: EmailMessage): Promise<void> {
    await this.transport.sendMail({
      from: { name: EMAIL_SENDER_NAME, address: this.options.from },
      to,
      subject,
      text,
      html,
    });
  }
}
