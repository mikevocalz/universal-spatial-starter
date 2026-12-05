// Payload's server-only email adapter. Better Auth remains the identity owner;
// both hosts use the same transactional sender without a second mail pipeline.
import type { PayloadEmailAdapter } from 'payload';
import type { SendTransactionalMail } from './email.ts';

const addressPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/i;
const allowedFields = new Set(['from', 'to', 'subject', 'text', 'html']);

function senderParts(value: string | undefined) {
  if (value === undefined || /[\r\n]/.test(value)) return undefined;
  const formatted = /^([^"<>]+) <([^<>]+)>$/.exec(value);
  const name = formatted?.[1]?.trim();
  const address = formatted?.[2]?.trim() ?? value.trim();
  return addressPattern.test(address) ? { address, name: name ?? 'ATELIER' } : undefined;
}

/** Only the supported transactional subset, with a single recipient and a fixed verified sender. */
export function createPayloadEmailAdapter(from: string | undefined, send: SendTransactionalMail | undefined): PayloadEmailAdapter<void> {
  const sender = senderParts(from);
  return () => ({
    name: 'atelier-resend',
    defaultFromAddress: sender?.address ?? 'no-reply@example.invalid',
    defaultFromName: sender?.name ?? 'ATELIER',
    async sendEmail(message) {
      if (sender === undefined || send === undefined) {
        // Register even when off: Payload's default console transport can print
        // private mail content including recovery URLs.
        throw new Error('Payload email is off. Configure RESEND_API_KEY and AUTH_EMAIL_FROM.');
      }
      if (Object.entries(message).some(([key, value]) => value !== undefined && !allowedFields.has(key))) {
        throw new Error('Unsupported Payload email option.');
      }
      const { to, subject, html, text } = message;
      if (typeof to !== 'string' || !addressPattern.test(to) || to.length > 254 ||
        typeof subject !== 'string' || subject.trim().length === 0 || subject.length > 255 || /[\r\n]/.test(subject)) {
        throw new Error('Payload email requires one recipient and a valid subject.');
      }

      // The configured sender is used regardless of callers' nodemailer-style
      // `from` field. Trusted templates cannot select a different identity.
      if (typeof text === 'string' && text.trim().length > 0 && (html === undefined || typeof html === 'string')) {
        await send({ to, subject, text, ...(html === undefined ? {} : { html }) });
      } else if (text === undefined && typeof html === 'string' && html.trim().length > 0) {
        await send({ to, subject, html });
      } else {
        throw new Error('Payload email requires a text or HTML body.');
      }
    },
  });
}
