// The one scrubber every Sentry runtime runs before anything leaves the
// device or server: beforeSend, beforeSendTransaction (native),
// beforeSendSpan (web and server) and beforeBreadcrumb all call into here.
// It is SDK-agnostic on purpose: the React Native SDK (core 10.x) and the
// Next.js SDK (core 11.x) hand it events of the same shape, and the unit tests
// (scrub.test.ts) run it under plain Node.
//
// What it removes, wherever it appears:
// - authorization, cookie, set-cookie and other credential headers
// - values under password / token / secret / card / cvc / iban /
//   account-number style keys
// - request bodies, and any Stripe or RevenueCat payload object
// - email addresses and phone numbers inside strings
// - query-string and fragment parameters that carry tokens or codes
// - image, video and camera attachments, and stack-frame local variables
// - every user field except the opaque id

export const FILTERED = '[Filtered]';
export const FILTERED_PAYMENT = '[Filtered payment payload]';
export const FILTERED_EMAIL = '[email]';
export const FILTERED_PHONE = '[phone]';
export const FILTERED_IP = '[ip]';

const MAX_DEPTH = 8;

type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const normalizeKey = (key: string) => key.toLowerCase().replace(/[^a-z0-9]/g, '');

// A key is sensitive when its normalized form contains one of these...
const SENSITIVE_KEY_PARTS = [
  'password',
  'passwd',
  'passphrase',
  'secret',
  'token',
  'apikey',
  'authorization',
  'authtoken',
  'cookie',
  'session',
  'cardnumber',
  'creditcard',
  'debitcard',
  'cardholder',
  'cvc',
  'cvv',
  'iban',
  'swiftcode',
  'bankcode',
  'accountnumber',
  'routingnumber',
  'sortcode',
  'ssn',
  'privatekey',
  'signature',
  'credential',
  'jwt',
  'bearer',
  'refreshtoken',
  'clientsecret',
  'webhooksecret',
];
// ...or is exactly one of these (too short to match as a substring).
const SENSITIVE_KEY_EXACT = new Set(['auth', 'pwd', 'pin', 'otp', 'card', 'pan', 'exp', 'expiry', 'cvn', 'bic', 'sig']);

// Query and fragment parameters also hide one-time codes and identifiers.
const SENSITIVE_PARAM_EXACT = new Set([
  ...SENSITIVE_KEY_EXACT,
  'code',
  'state',
  'key',
  'nonce',
  'ticket',
  'email',
  'phone',
  'mobile',
]);

export function isSensitiveKey(key: string): boolean {
  const k = normalizeKey(key);
  if (!k) return false;
  return SENSITIVE_KEY_EXACT.has(k) || SENSITIVE_KEY_PARTS.some((part) => k.includes(part));
}

function isSensitiveParam(key: string): boolean {
  const k = normalizeKey(key);
  return isSensitiveKey(key) || SENSITIVE_PARAM_EXACT.has(k) || k.endsWith('email');
}

// ---------- strings ----------

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// A phone number needs a leading + or a separator between digit groups, so
// timestamps, ids and version strings are left alone. Dates (2026-11-29) do
// not match: the middle group needs three digits.
const PHONE = /(?<![\w.])(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-])\d{3,4}[\s.-]?\d{3,4}(?![\w])/g;
const IPV4 = /(?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w.])/g;
const URL_IN_TEXT = /\bhttps?:\/\/[^\s"'<>]+/gi;

/** Removes token-carrying query and fragment parameters from one URL or path. */
export function scrubUrl(url: string): string {
  const scrubParams = (params: string) =>
    params
      .split('&')
      .map((pair) => {
        const eq = pair.indexOf('=');
        if (eq < 0) return pair;
        let name = pair.slice(0, eq);
        try {
          name = decodeURIComponent(name.replace(/\+/g, ' '));
        } catch {
          // keep the raw name
        }
        return isSensitiveParam(name) ? `${pair.slice(0, eq)}=${FILTERED}` : pair;
      })
      .join('&');

  const hashAt = url.indexOf('#');
  const beforeHash = hashAt >= 0 ? url.slice(0, hashAt) : url;
  const hash = hashAt >= 0 ? url.slice(hashAt + 1) : null;
  const queryAt = beforeHash.indexOf('?');
  const base = queryAt >= 0 ? beforeHash.slice(0, queryAt) : beforeHash;
  const query = queryAt >= 0 ? beforeHash.slice(queryAt + 1) : null;

  let out = base;
  if (query !== null) out += `?${scrubParams(query)}`;
  // A fragment that holds parameters (OAuth implicit flow: #access_token=...).
  if (hash !== null) out += `#${hash.includes('=') ? scrubParams(hash) : hash}`;
  return out;
}

/** Scrubs a query string with or without its leading `?` (`http.query`, `url.query`). */
export function scrubQuery(query: string): string {
  const bare = query.replace(/^\?/, '');
  const out = scrubUrl(`?${bare}`).slice(1);
  return query.startsWith('?') ? `?${out}` : out;
}

/** Scrubs a fragment with or without its leading `#` (`http.fragment`), e.g. `#access_token=...`. */
export function scrubFragment(fragment: string): string {
  const bare = fragment.replace(/^#/, '');
  const out = scrubUrl(`#${bare}`).slice(1);
  return fragment.startsWith('#') ? `#${out}` : out;
}

// `name=value` with the name at the start or after a separator: a bare query
// string (`token=abc&page=2`) or one inside other text (`GET /x code=1`).
const PARAM_PAIR = /(^|[?&#;,\s])([^\s=&#?;,]+)=([^&#\s;,]*)/g;

/** Masks the value of every sensitive `name=value` pair (token, code, key, email...) in text. */
export function scrubParamPairs(value: string): string {
  if (!value.includes('=')) return value;
  return value.replace(PARAM_PAIR, (match: string, lead: string, name: string) => {
    let decoded = name;
    try {
      decoded = decodeURIComponent(name.replace(/\+/g, ' '));
    } catch {
      // keep the raw name
    }
    return isSensitiveParam(decoded) ? `${lead}${name}=${FILTERED}` : match;
  });
}

/** Masks emails, IPv4 addresses and phone numbers, and scrubs the query of any URL in the text. */
export function scrubString(value: string): string {
  if (!value) return value;
  return value
    .replace(URL_IN_TEXT, (url) => scrubUrl(url))
    .replace(EMAIL, FILTERED_EMAIL)
    .replace(IPV4, FILTERED_IP)
    .replace(PHONE, FILTERED_PHONE);
}

// ---------- payment payloads ----------

// Stripe objects carry `object` plus an id with a known prefix; Stripe
// events and RevenueCat webhooks have their own envelopes. Any of these in an
// event's extra data or contexts is replaced whole.
const STRIPE_ID = /^(pi|ch|cs|evt|in|cus|sub|pm|src|seti|si|tok|card|ba|acct|re|py|txn|price|prod|cpn|promo)_[A-Za-z0-9]/;
const STRIPE_OBJECTS = new Set([
  'event',
  'payment_intent',
  'payment_method',
  'setup_intent',
  'charge',
  'checkout.session',
  'customer',
  'invoice',
  'subscription',
  'refund',
  'source',
  'token',
  'card',
  'bank_account',
  'payout',
  'balance_transaction',
]);

export function isPaymentPayload(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const object = value.object;
  if (typeof object === 'string' && STRIPE_OBJECTS.has(object)) return true;
  if (typeof value.id === 'string' && STRIPE_ID.test(value.id) && typeof object === 'string') return true;
  if (typeof value.client_secret === 'string') return true;
  // RevenueCat webhook: { api_version, event: { type, app_user_id, ... } }
  const event = value.event;
  if (isRecord(event) && ('app_user_id' in event || 'original_app_user_id' in event)) return true;
  // RevenueCat CustomerInfo / subscriber payloads.
  if ('subscriber' in value && isRecord(value.subscriber) && 'entitlements' in value.subscriber) return true;
  if ('originalAppUserId' in value && 'entitlements' in value) return true;
  return false;
}

// ---------- generic values ----------

/** Recursively scrubs a value: sensitive keys, payment payloads, emails, phones, URL tokens. */
export function scrubValue(value: unknown, depth = 0, seen: WeakSet<object> = new WeakSet()): unknown {
  if (typeof value === 'string') return scrubString(value);
  if (typeof value !== 'object' || value === null) return value;
  if (depth >= MAX_DEPTH) return '[Truncated]';
  if (seen.has(value)) return '[Circular]';
  seen.add(value);
  if (Array.isArray(value)) return value.map((item) => scrubValue(item, depth + 1, seen));
  if (isPaymentPayload(value)) return FILTERED_PAYMENT;
  const out: Json = {};
  for (const [key, item] of Object.entries(value)) {
    out[key] = isSensitiveKey(key) ? FILTERED : scrubValue(item, depth + 1, seen);
  }
  return out;
}

function scrubRecord<T>(value: T): T {
  return (isRecord(value) ? scrubValue(value) : value) as T;
}

// Headers whose names do not look sensitive but still carry credentials.
const CREDENTIAL_HEADERS = new Set(['authorization', 'proxyauthorization', 'cookie', 'setcookie', 'xapikey', 'xauthtoken', 'xcsrftoken', 'xxsrftoken', 'stripesignature', 'xrevenuecatsignature']);

export function scrubHeaders(headers: unknown): unknown {
  if (!isRecord(headers)) return headers;
  const out: Json = {};
  for (const [key, value] of Object.entries(headers)) {
    out[key] = CREDENTIAL_HEADERS.has(normalizeKey(key)) || isSensitiveKey(key) ? FILTERED : typeof value === 'string' ? scrubString(value) : value;
  }
  return out;
}

// ---------- events ----------

/** The subset of a Sentry event the scrubber touches. Both SDKs' event types fit it. */
export interface ScrubbableEvent {
  message?: string;
  logentry?: { message?: string; formatted?: string; params?: unknown[] };
  transaction?: string;
  request?: {
    url?: string;
    query_string?: unknown;
    headers?: Record<string, string>;
    cookies?: unknown;
    data?: unknown;
    env?: unknown;
  };
  user?: { id?: string | number; [key: string]: unknown };
  tags?: Record<string, unknown>;
  extra?: Record<string, unknown>;
  contexts?: Record<string, unknown>;
  breadcrumbs?: ScrubbableBreadcrumb[];
  exception?: {
    values?: {
      value?: string;
      stacktrace?: { frames?: { vars?: unknown }[] };
    }[];
  };
  spans?: { description?: string; data?: Record<string, unknown> }[];
}

export interface ScrubbableBreadcrumb {
  category?: string;
  message?: string;
  data?: Record<string, unknown>;
}

export interface ScrubbableAttachment {
  filename?: string;
  contentType?: string;
}

const MEDIA_FILE = /\.(png|jpe?g|heic|heif|webp|gif|bmp|tiff?|dng|raw|yuv|avif|mp4|mov|m4v|webm)$/i;
const MEDIA_NAME = /(screenshot|camera|frame|photo|capture|snapshot|room)/i;

/** True for an attachment that could hold a picture of a room or a camera frame. */
export function isMediaAttachment(attachment: ScrubbableAttachment): boolean {
  const type = attachment.contentType?.toLowerCase() ?? '';
  if (type.startsWith('image/') || type.startsWith('video/')) return true;
  const name = attachment.filename ?? '';
  return MEDIA_FILE.test(name) || MEDIA_NAME.test(name);
}

/** Drops media attachments from an event hint in place (the SDK reads the same array afterwards). */
export function scrubAttachments(hint: { attachments?: ScrubbableAttachment[] } | undefined): void {
  const list = hint?.attachments;
  if (!Array.isArray(list)) return;
  for (let i = list.length - 1; i >= 0; i -= 1) {
    if (isMediaAttachment(list[i]!)) list.splice(i, 1);
  }
}

function scrubRequest(request: NonNullable<ScrubbableEvent['request']>): NonNullable<ScrubbableEvent['request']> {
  const out = { ...request };
  if (typeof out.url === 'string') out.url = scrubUrl(out.url);
  if (typeof out.query_string === 'string') out.query_string = scrubUrl(`?${out.query_string}`).slice(1);
  else if (out.query_string !== undefined) out.query_string = scrubValue(out.query_string);
  if (out.headers) out.headers = scrubHeaders(out.headers) as Record<string, string>;
  // Bodies never leave: they are where card data, passwords and webhook
  // payloads live. Cookies and the server environment go with them.
  delete out.data;
  delete out.cookies;
  delete out.env;
  return out;
}

function scrubUser(user: NonNullable<ScrubbableEvent['user']>): ScrubbableEvent['user'] {
  // Only the opaque Better Auth id (set through setObservabilityUser) is
  // kept. Email, username and IP address are dropped.
  return user.id === undefined ? undefined : { id: user.id };
}

// Breadcrumb data can carry a bare query string anywhere, so every string in
// it also has its sensitive `name=value` pairs masked.
function maskParamsDeep(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') return scrubParamPairs(value);
  if (typeof value !== 'object' || value === null || depth >= MAX_DEPTH) return value;
  if (Array.isArray(value)) return value.map((item) => maskParamsDeep(item, depth + 1));
  const out: Json = {};
  for (const [key, item] of Object.entries(value)) out[key] = maskParamsDeep(item, depth + 1);
  return out;
}

export function scrubBreadcrumb<B extends ScrubbableBreadcrumb>(breadcrumb: B): B {
  const out = { ...breadcrumb };
  if (typeof out.message === 'string') out.message = scrubParamPairs(scrubString(out.message));
  if (isRecord(out.data)) {
    const data: Json = { ...out.data };
    for (const key of ['url', 'from', 'to', 'href']) {
      if (typeof data[key] === 'string') data[key] = scrubUrl(data[key]);
    }
    // Sentry core 10 splits the query and fragment off fetch, xhr and http
    // breadcrumbs (`http.query`, `http.fragment`).
    if (typeof data['http.query'] === 'string') data['http.query'] = scrubQuery(data['http.query']);
    if (typeof data['http.fragment'] === 'string') data['http.fragment'] = scrubFragment(data['http.fragment']);
    // fetch / xhr breadcrumbs: bodies and headers are never kept.
    for (const key of ['body', 'request_body', 'response_body', 'requestBody', 'responseBody', 'input', 'response']) delete data[key];
    if (data.headers !== undefined) data.headers = scrubHeaders(data.headers);
    out.data = maskParamsDeep(scrubValue(data)) as Json;
  }
  return out;
}

/**
 * Scrubs an error or transaction event in place of the SDK's own copy and
 * returns it. Pass the hint too, so media attachments are removed.
 */
export function scrubEvent<E extends ScrubbableEvent>(event: E, hint?: { attachments?: ScrubbableAttachment[] }): E {
  scrubAttachments(hint);
  const out: E = { ...event };
  if (typeof out.message === 'string') out.message = scrubString(out.message);
  if (out.logentry) {
    out.logentry = {
      ...out.logentry,
      message: out.logentry.message === undefined ? undefined : scrubString(out.logentry.message),
      formatted: out.logentry.formatted === undefined ? undefined : scrubString(out.logentry.formatted),
      params: out.logentry.params === undefined ? undefined : (scrubValue(out.logentry.params) as unknown[]),
    };
  }
  if (typeof out.transaction === 'string') out.transaction = scrubUrl(out.transaction);
  if (out.request) out.request = scrubRequest(out.request);
  if (out.user) out.user = scrubUser(out.user);
  if (out.tags) out.tags = scrubRecord(out.tags);
  if (out.extra) out.extra = scrubRecord(out.extra);
  if (out.contexts) out.contexts = scrubRecord(out.contexts);
  if (Array.isArray(out.breadcrumbs)) out.breadcrumbs = out.breadcrumbs.map((b) => scrubBreadcrumb(b));
  if (out.exception?.values) {
    out.exception = {
      ...out.exception,
      values: out.exception.values.map((value) => ({
        ...value,
        value: typeof value.value === 'string' ? scrubString(value.value) : value.value,
        stacktrace: value.stacktrace?.frames
          ? {
              ...value.stacktrace,
              // Local variables can hold anything the failing function held.
              frames: value.stacktrace.frames.map(({ vars: _vars, ...frame }) => frame),
            }
          : value.stacktrace,
      })),
    };
  }
  if (Array.isArray(out.spans)) {
    out.spans = out.spans.map((span) => ({
      ...span,
      description: typeof span.description === 'string' ? scrubString(span.description) : span.description,
      data: span.data ? scrubSpanAttributes(span.data) : span.data,
    }));
  }
  return out;
}

// ---------- spans ----------

const URL_ATTRIBUTES = new Set(['url', 'url.full', 'url.query', 'url.fragment', 'http.url', 'http.target', 'http.query', 'http.fragment', 'url.path', 'http.request.url', 'navigation.from', 'navigation.to']);
const QUERY_ATTRIBUTES = new Set(['url.query', 'http.query']);
// Sentry core 10 sets `http.fragment` on fetch spans (core/fetch.js, getFetchSpanAttributes).
const FRAGMENT_ATTRIBUTES = new Set(['url.fragment', 'http.fragment']);

function scrubUrlAttribute(key: string, value: string): string {
  if (QUERY_ATTRIBUTES.has(key)) return scrubString(scrubQuery(value));
  if (FRAGMENT_ATTRIBUTES.has(key)) return scrubString(scrubFragment(value));
  return scrubString(scrubUrl(value));
}
const HEADER_ATTRIBUTE = /^http\.(request|response)\.header\./;
const BODY_ATTRIBUTE = /(^|\.)(body|payload)(\.|$)|db\.query\.parameter|db\.statement\.params/;

/** Scrubs span attributes (static `data` or streamed `attributes`). */
export function scrubSpanAttributes<A extends Record<string, unknown>>(attributes: A): A {
  const out: Json = {};
  for (const [key, value] of Object.entries(attributes)) {
    if (HEADER_ATTRIBUTE.test(key)) {
      const header = key.replace(HEADER_ATTRIBUTE, '');
      out[key] = CREDENTIAL_HEADERS.has(normalizeKey(header)) || isSensitiveKey(header) ? FILTERED : value;
    } else if (BODY_ATTRIBUTE.test(key)) {
      out[key] = FILTERED;
    } else if (isSensitiveKey(key.split('.').pop() ?? key)) {
      out[key] = FILTERED;
    } else if (typeof value === 'string') {
      out[key] = URL_ATTRIBUTES.has(key) ? scrubUrlAttribute(key, value) : scrubString(value);
    } else {
      out[key] = scrubValue(value);
    }
  }
  return out as A;
}

/** beforeSendSpan for span streaming (Next.js SDK 11, `traceLifecycle: 'stream'`). */
export function scrubStreamedSpan<S extends { name: string; attributes?: Record<string, unknown> }>(span: S): S {
  return {
    ...span,
    name: scrubString(span.name),
    attributes: span.attributes ? scrubSpanAttributes(span.attributes) : span.attributes,
  };
}
