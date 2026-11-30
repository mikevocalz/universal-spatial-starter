// The one scrubber for anything a webhook or audit row keeps as text. Rows
// never hold a raw body; this cleans what they do hold (an error message, a
// summary value) of keys, tokens, signatures, card-like numbers and emails.
// src/__tests__/scrub.test.ts pins what it removes.

const PATTERNS: readonly [RegExp, string][] = [
  // Stripe secret, restricted and publishable keys, webhook secrets, client secrets.
  [/\b(?:sk|rk|pk)_(?:test|live)_[A-Za-z0-9]+/g, '[stripe-key]'],
  [/\bwhsec_[A-Za-z0-9]+/g, '[webhook-secret]'],
  [/\b(?:pi|seti)_[A-Za-z0-9]+_secret_[A-Za-z0-9]+/g, '[client-secret]'],
  // RevenueCat secret and public API keys.
  [/\bsk_[A-Za-z0-9]{20,}/g, '[api-key]'],
  [/\b(?:appl|goog|amzn|strp|rcb)_[A-Za-z0-9]{10,}/g, '[api-key]'],
  // Authorization header values and bearer tokens, JWTs.
  [/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, '[credential]'],
  [/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, '[jwt]'],
  // Stripe-Signature header contents.
  [/\bt=\d+,v1=[0-9a-f]+(?:,v0=[0-9a-f]+)?/g, '[signature]'],
  // 13 to 19 digits, optionally grouped: anything shaped like a card number.
  [/\b(?:\d[ -]?){12,18}\d\b/g, '[number]'],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]'],
  // Connection strings.
  [/\b(?:postgres(?:ql)?|mysql|redis):\/\/\S+/gi, '[connection-string]'],
];

/** Longest text a row keeps from one value. */
export const MAX_SCRUBBED_LENGTH = 500;

/** `text` with every secret-shaped run replaced, cut to {@link MAX_SCRUBBED_LENGTH}. */
export function scrubText(text: string): string {
  let out = text;
  for (const [pattern, replacement] of PATTERNS) out = out.replace(pattern, replacement);
  return out.length > MAX_SCRUBBED_LENGTH ? `${out.slice(0, MAX_SCRUBBED_LENGTH - 1)}…` : out;
}

/** An error as one scrubbed line: its name and message, never its stack or cause. */
export function scrubError(error: unknown): string {
  if (error instanceof Error) return scrubText(`${error.name}: ${error.message}`);
  return scrubText(typeof error === 'string' ? error : 'Unknown error');
}
