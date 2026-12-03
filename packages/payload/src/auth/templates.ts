// Every Better Auth mail ATELIER sends. Pure functions: input in, subject,
// HTML and text out. The structure is NYC-MON's (packages/payload/src/auth/
// templates.ts); the copy and colours are ATELIER's: a rebrand edits
// BRAND, and the colours follow `semantic` in packages/theme/tokens.ts. A
// link is always written out in the text part too, for clients that show
// text only.
import { semantic } from '@acme/theme';
import type { AuthMail } from './email.ts';

/** A rendered mail without its recipient. */
export type MailContent = Omit<AuthMail, 'to'>;

/** The store name every mail signs with. */
export const BRAND = 'ATELIER';

/* Light-scheme tokens, inlined as values because mail clients get no
   stylesheet import. */
const SURFACE = semantic.surface.light;
const RAISED = semantic['surface-raised'].light;
const TEXT = semantic.text.light;
const MUTED = semantic['text-muted'].light;
const CTA = semantic.cta.light;
const ON_CTA = semantic['on-cta'].light;
const SANS = "Helvetica, Arial, sans-serif";
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

/** Escapes text for an HTML body or attribute. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

interface Layout {
  subject: string;
  paragraphs: string[];
  action?: { label: string; url: string };
  code?: string;
  footer?: string;
}

function render({ subject, paragraphs, action, code, footer }: Layout): MailContent {
  const textParts = [...paragraphs];
  if (action !== undefined) textParts.push(`${action.label}: ${action.url}`);
  if (code !== undefined) textParts.push(code);
  if (footer !== undefined) textParts.push(footer);
  textParts.push(`${BRAND}`);

  const body = paragraphs
    .map((paragraph) => `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:24px;color:${TEXT};">${escapeHtml(paragraph)}</p>`)
    .join('');
  const button =
    action === undefined
      ? ''
      : `<p style="margin:24px 0;"><a href="${escapeHtml(action.url)}" style="display:inline-block;padding:12px 20px;background:${CTA};color:${ON_CTA};font-family:${SANS};font-size:15px;font-weight:600;text-decoration:none;">${escapeHtml(action.label)}</a></p>` +
        `<p style="margin:0 0 16px;font-family:${SANS};font-size:13px;line-height:20px;color:${MUTED};word-break:break-all;">${escapeHtml(action.url)}</p>`;
  const codeBlock =
    code === undefined
      ? ''
      : `<p style="margin:24px 0;font-family:${MONO};font-size:28px;letter-spacing:6px;color:${TEXT};">${escapeHtml(code)}</p>`;
  const foot =
    footer === undefined
      ? ''
      : `<p style="margin:24px 0 0;font-family:${SANS};font-size:13px;line-height:20px;color:${MUTED};">${escapeHtml(footer)}</p>`;

  const html =
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(subject)}</title></head>` +
    `<body style="margin:0;padding:0;background:${SURFACE};">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SURFACE};"><tr><td align="center" style="padding:32px 16px;">` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${RAISED};"><tr><td style="padding:32px;">` +
    `<p style="margin:0 0 24px;font-family:${SANS};font-size:13px;font-weight:700;letter-spacing:.2em;color:${TEXT};">${BRAND}</p>` +
    body +
    button +
    codeBlock +
    foot +
    `</td></tr></table></td></tr></table></body></html>`;

  return { subject, text: textParts.join('\n\n'), html };
}

/** Email verification after sign-up, and again on sign-in while unverified. */
export function verifyEmailMail(url: string): MailContent {
  return render({
    subject: `Confirm your email for ${BRAND}`,
    paragraphs: [`Confirm this address to finish setting up your ${BRAND} account.`],
    action: { label: 'Confirm email', url },
    footer: "If you didn't make an account, ignore this email.",
  });
}

/** Password reset link. */
export function resetPasswordMail(url: string): MailContent {
  return render({
    subject: `Reset your ${BRAND} password`,
    paragraphs: ['Use this link to choose a new password. It works for one hour, once.'],
    action: { label: 'Choose a new password', url },
    footer: "If you didn't ask for this, ignore this email. Your password stays the same.",
  });
}

/** Sent to the current address when someone asks to move the account to `newEmail`. */
export function changeEmailMail(newEmail: string, url: string): MailContent {
  return render({
    subject: `Confirm your new ${BRAND} email`,
    paragraphs: [`Someone asked to move this ${BRAND} account to ${newEmail}. Confirm to make the change.`],
    action: { label: 'Confirm the change', url },
    footer: "If you didn't ask for this, ignore this email and your address stays the same.",
  });
}

/** Provider ids as Better Auth stores them, to the names people know. */
function providerName(providerId: string): string {
  switch (providerId) {
    case 'google':
      return 'Google';
    case 'apple':
      return 'Apple';
    case 'credential':
      return 'Email and password';
    case 'passkey':
      return 'A passkey';
    default:
      return providerId;
  }
}

/** Notice when a sign-in method is added to an existing account. */
export function signInMethodAddedMail(providerId: string): MailContent {
  const name = providerName(providerId);
  return render({
    subject: `${name} sign-in was added to your ${BRAND} account`,
    paragraphs: [`${name} can now sign in to your ${BRAND} account.`],
    footer: "If you didn't do this, change your password.",
  });
}

/** Notice when a sign-in method is removed. */
export function signInMethodRemovedMail(providerId: string): MailContent {
  const name = providerName(providerId);
  return render({
    subject: `${name} sign-in was removed from your ${BRAND} account`,
    paragraphs: [`${name} can no longer sign in to your ${BRAND} account.`],
    footer: "If you didn't do this, change your password.",
  });
}
