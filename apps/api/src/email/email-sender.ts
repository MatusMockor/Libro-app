export const EMAIL_SENDER = Symbol('EMAIL_SENDER');

export interface EmailContent {
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

export interface EmailMessage extends EmailContent {
  readonly to: string;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}
