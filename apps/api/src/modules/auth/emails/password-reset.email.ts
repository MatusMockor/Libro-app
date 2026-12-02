import type { EmailContent } from '../../../email/email-sender.js';
import { escapeHtml } from '../../../email/escape-html.js';

export type EmailLocale = 'sk';

export const DEFAULT_EMAIL_LOCALE: EmailLocale = 'sk';

export interface PasswordResetEmailContext {
  readonly link: string;
  readonly validForMinutes: number;
}

function slovak({ link, validForMinutes }: PasswordResetEmailContext): EmailContent {
  const validity = `Odkaz platí ${String(validForMinutes)} minút a dá sa použiť iba raz.`;
  const ignore =
    'Ak si o obnovenie hesla nežiadal(a), tento e-mail ignoruj. Tvoje heslo sa nezmení.';

  return {
    subject: 'Obnovenie hesla do read more',
    text: [
      'Ahoj,',
      'nové heslo k svojmu účtu v read more si nastavíš cez tento odkaz:',
      link,
      validity,
      ignore,
      'read more',
    ].join('\n\n'),
    html: [
      '<p>Ahoj,</p>',
      '<p>nové heslo k svojmu účtu v read more si nastavíš cez tento odkaz:</p>',
      `<p><a href="${escapeHtml(link)}">Nastaviť nové heslo</a></p>`,
      `<p>${validity}</p>`,
      `<p>${ignore}</p>`,
      '<p>read more</p>',
    ].join('\n'),
  };
}

export const PASSWORD_RESET_EMAILS: Readonly<
  Record<EmailLocale, (context: PasswordResetEmailContext) => EmailContent>
> = { sk: slovak };
