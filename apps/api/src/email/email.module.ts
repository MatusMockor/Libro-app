import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EmailDriver } from '../config/email-driver.js';
import type { Env } from '../config/env.schema.js';
import { EMAIL_SENDER, type EmailSender } from './email-sender.js';
import { LogEmailSender } from './log-email.sender.js';
import { SmtpEmailSender } from './smtp-email.sender.js';

type Config = ConfigService<Env, true>;

const EMAIL_SENDERS: Readonly<Record<EmailDriver, (config: Config) => EmailSender>> = {
  smtp: (config) =>
    new SmtpEmailSender({
      host: config.get('SMTP_HOST', { infer: true }),
      port: config.get('SMTP_PORT', { infer: true }),
      secure: config.get('SMTP_SECURE', { infer: true }),
      allowInsecure: config.get('SMTP_ALLOW_INSECURE', { infer: true }),
      user: config.get('SMTP_USER', { infer: true }),
      password: config.get('SMTP_PASSWORD', { infer: true }),
      from: config.get('EMAIL_FROM', { infer: true }),
    }),
  log: () => new LogEmailSender(),
};

function emailSender(config: Config): EmailSender {
  return EMAIL_SENDERS[config.get('EMAIL_DRIVER', { infer: true })](config);
}

@Module({
  providers: [{ provide: EMAIL_SENDER, inject: [ConfigService], useFactory: emailSender }],
  exports: [EMAIL_SENDER],
})
export class EmailModule {}
