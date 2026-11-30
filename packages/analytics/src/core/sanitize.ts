// The one place event properties are scrubbed before they leave the device or
// the server. Runs twice on the client: on our own registry events (after the
// schema allowlist) and as the SDK's `before_send` hook, which also sees the
// SDK's automatic properties ($current_url, $referrer, $set).
//
// Rules (docs/analytics/posthog.md, "Privacy"):
// - keys that name personal or payment data are dropped, whatever the value
// - string values that look like an email, phone number, card number, token
//   or secret are dropped, whatever the key
// - URLs keep origin and path, and only campaign query parameters
// - search queries past SEARCH_QUERY_MAX are dropped; other text is capped
import { SEARCH_QUERY_MAX } from './events.ts';

export type Primitive = string | number | boolean | null;
export type SafeValue = Primitive | readonly SafeValue[] | { readonly [key: string]: SafeValue };
export type SafeProperties = Record<string, SafeValue>;

/** Longest kept string that is not a search query. */
export const TEXT_MAX = 200;
const MAX_DEPTH = 3;
const MAX_ARRAY = 50;

// Matched against the key with `$`, `-` and spaces removed and lower-cased.
const SENSITIVE_KEY =
  /e_?mail|phone|mobile|^tel$|telephone|passw|^pwd$|secret|token|api_?key|authori[sz]ation|^auth$|cookie|card|^pan$|cvc|cvv|iban|^bic$|swift|account_?(number|no)|routing|sort_?code|^ssn$|tax_?id|national_?id|passport|licen[cs]e_?(number|no)|address|street|post_?code|^zip|postal|^city$|latitude|longitude|^lat$|^lng$|^lon$|geo_?loc|birth|^dob$|first_?name|last_?name|full_?name|given_?name|family_?name|payment_?method|billing|bank/;

const SEARCH_KEY = /^(q|query|search|search_?query|search_?term|term)$/;
const URL_KEY = /(url|href|referrer|referer)$/;

/** Query parameters kept on URLs: campaign tags and ad click ids, for attribution. */
export const CAMPAIGN_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'gbraid',
  'wbraid',
  'fbclid',
  'msclkid',
  'ttclid',
  'li_fat_id',
  'twclid',
] as const;
const KEEP_PARAMS = new Set<string>(CAMPAIGN_PARAMS);

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const JWT = /\beyJ[\w-]{6,}\.[\w-]{6,}\.[\w-]+/;
const BEARER = /\b(bearer|basic)\s+[\w.~+/=-]{8,}/i;
const SECRET_PREFIX = /\b(sk|rk|pk)_(live|test)_\w{8,}|\bwhsec_\w{8,}|\bphx_\w{8,}|\bsk_\w{16,}/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPAQUE = /^[A-Za-z0-9_+/=-]{32,}$/;
// A run of digits and phone punctuation, anywhere in the text. The lookarounds
// keep it from starting inside a word (an id like order_123456789) or joining
// the digits of a time (12:30), so dates and ids aren't read as numbers.
const PHONE_RUN = /(?<![\w:])\+?\d[\d\s().-]{7,}\d(?![\w:])/g;

function normalizeKey(key: string): string {
  return key.replace(/^\$+/, '').replace(/[-\s]/g, '_').toLowerCase();
}

export function isSensitiveKey(key: string): boolean {
  return SENSITIVE_KEY.test(normalizeKey(key));
}

function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** True when any part of the text reads as a phone number: 9 to 15 digits, as E.164 allows. */
function hasPhoneNumber(text: string): boolean {
  for (const run of text.match(PHONE_RUN) ?? []) {
    const digits = run.replace(/\D/g, '').length;
    if (digits >= 9 && digits <= 15) return true;
  }
  return false;
}

function hasCardNumber(text: string): boolean {
  for (const run of text.match(/\d[\d -]{11,22}\d/g) ?? []) {
    const digits = run.replace(/\D/g, '');
    if (digits.length >= 13 && digits.length <= 19 && luhn(digits)) return true;
  }
  return false;
}

/** True when the text carries personal or secret data, whatever key it sits under. */
export function isSensitiveText(text: string): boolean {
  if (EMAIL.test(text) || JWT.test(text) || BEARER.test(text) || SECRET_PREFIX.test(text)) return true;
  if (hasCardNumber(text)) return true;
  if (hasPhoneNumber(text)) return true;
  const trimmed = text.trim();
  if (!UUID.test(trimmed) && OPAQUE.test(trimmed) && /\d/.test(trimmed) && /[A-Za-z]/.test(trimmed)) return true;
  return false;
}

/**
 * Origin and path, plus campaign parameters. Drops credentials, the hash and
 * every other query parameter, since those are where reset tokens, emails and
 * search text end up. Returns undefined when nothing safe is left.
 */
export function sanitizeUrl(value: string): string | undefined {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    // A relative path: keep it without its query or hash.
    const path = value.split(/[?#]/, 1)[0] ?? '';
    return path && !isSensitiveText(path) ? path.slice(0, TEXT_MAX) : undefined;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return url.protocol;
  const kept = new URLSearchParams();
  for (const [key, param] of url.searchParams) {
    if (KEEP_PARAMS.has(key.toLowerCase()) && !isSensitiveText(param)) kept.set(key.toLowerCase(), param.slice(0, TEXT_MAX));
  }
  const query = kept.toString();
  const path = isSensitiveText(url.pathname) ? '/' : url.pathname;
  return `${url.origin}${path}${query ? `?${query}` : ''}`;
}

function sanitizeValue(key: string, value: unknown, depth: number): SafeValue | undefined {
  if (value === null) return null;
  switch (typeof value) {
    case 'boolean':
      return value;
    case 'number':
      return Number.isFinite(value) ? value : undefined;
    case 'string': {
      const normalized = normalizeKey(key);
      if (SEARCH_KEY.test(normalized)) {
        const query = value.trim().replace(/\s+/g, ' ');
        return query.length > 0 && query.length <= SEARCH_QUERY_MAX && !isSensitiveText(query) ? query : undefined;
      }
      if (URL_KEY.test(normalized)) return sanitizeUrl(value);
      if (isSensitiveText(value)) return undefined;
      return value.length > TEXT_MAX ? value.slice(0, TEXT_MAX) : value;
    }
    case 'object': {
      if (depth >= MAX_DEPTH) return undefined;
      if (Array.isArray(value)) {
        const out: SafeValue[] = [];
        for (const item of value.slice(0, MAX_ARRAY)) {
          const safe = sanitizeValue(key, item, depth + 1);
          if (safe !== undefined) out.push(safe);
        }
        return out;
      }
      if (value instanceof Date) return value.toISOString();
      return sanitizeObject(value as Record<string, unknown>, depth + 1);
    }
    default:
      return undefined;
  }
}

function sanitizeObject(input: Readonly<Record<string, unknown>>, depth: number): SafeProperties {
  const out: SafeProperties = {};
  for (const [key, value] of Object.entries(input)) {
    if (isSensitiveKey(key)) continue;
    const safe = sanitizeValue(key, value, depth);
    if (safe !== undefined) out[key] = safe;
  }
  return out;
}

/** Scrubs one property object. Never throws; returns a new object. */
export function sanitizeProperties(input: Readonly<Record<string, unknown>> | undefined | null): SafeProperties {
  return input ? sanitizeObject(input, 0) : {};
}

/** The event shape both client SDKs hand to `before_send`. */
export interface SanitizableEvent {
  event: string;
  properties?: Record<string, unknown>;
  $set?: Record<string, unknown>;
  $set_once?: Record<string, unknown>;
}

// SDK bookkeeping keys that must pass through untouched: `token` carries the
// project key (ingest rejects events without it) and the others are ids the
// SDK generated.
const SDK_KEYS = new Set(['token', '$session_id', '$window_id', '$device_id', 'distinct_id', '$anon_distinct_id', '$insert_id', '$user_id']);

/**
 * `before_send` for posthog-js and posthog-react-native. Keeps the SDK's own
 * ids and scrubs everything else, including person properties.
 */
export function sanitizeEvent<E extends SanitizableEvent>(event: E): E {
  const properties: Record<string, unknown> = {};
  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(event.properties ?? {})) {
    if (SDK_KEYS.has(key)) properties[key] = value;
    else rest[key] = value;
  }
  const next: E = { ...event, properties: { ...sanitizeProperties(rest), ...properties } };
  if (event.$set) next.$set = sanitizeProperties(event.$set);
  if (event.$set_once) next.$set_once = sanitizeProperties(event.$set_once);
  return next;
}
