import type { EmailMessage, EmailSender } from '../../src/email/email-sender.js';

export class CapturingEmailSender implements EmailSender {
  readonly sent: EmailMessage[] = [];

  private failure: Error | undefined;

  send(message: EmailMessage): Promise<void> {
    if (this.failure) {
      return Promise.reject(this.failure);
    }

    this.sent.push(message);
    return Promise.resolve();
  }

  failWith(error: Error): void {
    this.failure = error;
  }

  clear(): void {
    this.sent.length = 0;
    this.failure = undefined;
  }
}
