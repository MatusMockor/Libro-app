import type { AddressInfo } from 'node:net';
import { SMTPServer } from 'smtp-server';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SmtpEmailSender } from '../src/email/smtp-email.sender.js';

interface ReceivedEmail {
  readonly from: string | undefined;
  readonly to: string[];
  readonly user: string | undefined;
  readonly raw: string;
}

const received: ReceivedEmail[] = [];

const server = new SMTPServer({
  disabledCommands: ['STARTTLS'],
  allowInsecureAuth: true,
  authOptional: true,
  logger: false,
  onAuth(auth, _session, callback) {
    if (auth.username !== 'libro' || auth.password !== 'smtp-password') {
      callback(new Error('Invalid username or password'));
      return;
    }

    callback(null, { user: auth.username });
  },
  onData(stream, session, callback) {
    const chunks: Buffer[] = [];
    stream.on('data', (chunk: Buffer) => chunks.push(chunk));
    stream.on('end', () => {
      received.push({
        from: session.envelope.mailFrom === false ? undefined : session.envelope.mailFrom.address,
        to: session.envelope.rcptTo.map(({ address }) => address),
        user: typeof session.user === 'string' ? session.user : undefined,
        raw: Buffer.concat(chunks).toString('utf8'),
      });
      callback();
    });
  },
});

let port = 0;

interface SenderOptions {
  readonly user?: string;
  readonly password?: string;
  readonly allowInsecure?: boolean;
}

function sender({ user, password, allowInsecure = true }: SenderOptions = {}): SmtpEmailSender {
  return new SmtpEmailSender({
    host: '127.0.0.1',
    port,
    secure: false,
    allowInsecure,
    user,
    password,
    from: 'noreply@readmore.example.test',
  });
}

const MESSAGE = {
  to: 'ann.reader@example.test',
  subject: 'Password reset',
  text: 'Plain text body',
  html: '<p>HTML body</p>',
};

describe('SmtpEmailSender', () => {
  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    port = (server.server.address() as AddressInfo).port;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      server.close(resolve);
    });
  });

  beforeEach(() => {
    received.length = 0;
  });

  it('delivers the message with a text and an HTML part from read more', async () => {
    await sender().send(MESSAGE);

    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      from: 'noreply@readmore.example.test',
      to: ['ann.reader@example.test'],
      user: undefined,
    });
    expect(received[0]?.raw).toContain('From: read more <noreply@readmore.example.test>');
    expect(received[0]?.raw).toContain('Subject: Password reset');
    expect(received[0]?.raw).toContain('Content-Type: text/plain');
    expect(received[0]?.raw).toContain('Plain text body');
    expect(received[0]?.raw).toContain('Content-Type: text/html');
    expect(received[0]?.raw).toContain('<p>HTML body</p>');
  });

  it('authenticates with the configured user and password', async () => {
    await sender({ user: 'libro', password: 'smtp-password' }).send(MESSAGE);

    expect(received.map(({ user }) => user)).toEqual(['libro']);
  });

  it('refuses to send without TLS unless an insecure connection is allowed', async () => {
    await expect(sender({ allowInsecure: false }).send(MESSAGE)).rejects.toThrow();
    expect(received).toEqual([]);
  });

  it('rejects when the server refuses the credentials', async () => {
    await expect(sender({ user: 'libro', password: 'wrong' }).send(MESSAGE)).rejects.toThrow();
    expect(received).toEqual([]);
  });
});
