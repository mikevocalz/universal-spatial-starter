// Transactional email through Resend. One sender for every Better Auth mail;
// the words live in ./templates.ts.
import { Resend } from 'resend';
import { senderParts } from './mail-address.ts';
import type { AuthEnv } from './env.ts';

/** One outgoing mail. */
export interface AuthMail {
  to: string;
  subject: string;
  text: string;
  /** HTML body. Every template supplies one; `text` is the fallback part. */
  html?: string;
}

type TransactionalMail = AuthMail | { to: string; subject: string; text?: never; html: string };

/** Sends through the shared Resend account, or rejects without exposing message content. */
export type SendTransactionalMail = (mail: TransactionalMail) => Promise<void>;

/**
 * A sender, or `undefined` when Resend is not configured. `undefined` means
 * this environment cannot send mail, and every flow that depends on mail
 * stays switched off.
 */
export function createAuthMailer(env: Pick<AuthEnv, 'resendApiKey' | 'emailFrom'>): SendTransactionalMail | undefined {
  const { resendApiKey, emailFrom } = env;
  if (resendApiKey === undefined || emailFrom === undefined || senderParts(emailFrom) === undefined) return undefined;

  const resend = new Resend(resendApiKey);

  return async ({ to, subject, text, html }) => {
    try {
      const body = text === undefined && html !== undefined
        ? { html }
        : { text: text ?? '', ...(html === undefined ? {} : { html }) };
      const result = await resend.emails.send({ from: emailFrom, to, subject, ...body });
      if (result.data?.id) return;
    } catch {
      // SDK and network errors can contain message data. Don't propagate them.
    }
    throw new Error('Resend could not send transactional email.');
  };
}
