// Transactional email through Resend (ported from NYC-MON
// packages/payload/src/auth/email.ts). One sender for every Better Auth mail;
// the words live in ./templates.ts.
import { Resend } from 'resend';
import type { AuthEnv } from './env.ts';

/** One outgoing mail. */
export interface AuthMail {
  to: string;
  subject: string;
  text: string;
  /** HTML body. Every template supplies one; `text` is the fallback part. */
  html?: string;
}

/** Sends one mail or rejects with the provider's reason. */
export type SendAuthMail = (mail: AuthMail) => Promise<void>;

/**
 * A sender, or `undefined` when Resend is not configured. `undefined` means
 * this environment cannot send mail, and every flow that depends on mail
 * stays switched off.
 */
export function createAuthMailer(env: Pick<AuthEnv, 'resendApiKey' | 'emailFrom'>): SendAuthMail | undefined {
  const { resendApiKey, emailFrom } = env;
  if (resendApiKey === undefined || emailFrom === undefined) return undefined;

  const resend = new Resend(resendApiKey);

  return async ({ to, subject, text, html }) => {
    const { error } = await resend.emails.send({
      from: emailFrom,
      to,
      subject,
      text,
      ...(html === undefined ? {} : { html }),
    });
    if (error) {
      throw new Error(`Resend refused the "${subject}" mail: ${error.name}: ${error.message}`);
    }
  };
}
