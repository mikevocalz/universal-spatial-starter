import type { BagLineInput } from '../storefront/quote.ts';

/**
 * Guest bag merge on sign-in (spec §W4: "On sign-in the guest bag merges
 * into the customer's bag"). After a successful sign-in the client posts its
 * guest lines once to W4a's `POST /payload-api/bags/merge`
 * (docs/evidence/W4/CONTRACT.md, "Guest bag merge") and takes the account
 * bag from the reply. This module has no React and no platform code, so
 * `guest-bag-merge.test.ts` drives it with a fake fetch.
 *
 * A bag line here is the local store's (piece slug, material id, quantity).
 * On the wire the slug is the contract's opaque `productId` and the material
 * is its `variantId`.
 */

/** One line as the contract sends it. */
export interface MergeLine {
  readonly productId: string;
  readonly variantId?: string;
  readonly quantity: number;
}

/** The contract's limits: each line at most 99, at most 100 lines. */
export const MAX_LINE_QUANTITY = 99;
export const MAX_LINES = 100;

export type MergeOutcome =
  /** The server applied the lines and answered with the account bag. */
  | { kind: 'merged'; attempts: number; bag: readonly BagLineInput[] }
  /** An empty bag: nothing was sent. */
  | { kind: 'empty' }
  /** Gave up. `retryable` is false for a refusal that retrying cannot fix (401, 400, 422). */
  | { kind: 'failed'; attempts: number; status: number; retryable: boolean };

export interface MergeTransport {
  /** Absolute URL of the merge endpoint. */
  readonly url: string;
  readonly fetch: (url: string, init: RequestInit) => Promise<Response>;
  /** Extra headers per attempt: the native session cookie. Web sends the cookie itself. */
  readonly headers?: () => Promise<Readonly<Record<string, string>>>;
  /** `include` on web so the first-party session cookie goes along. */
  readonly credentials?: RequestCredentials;
  readonly sleep?: (ms: number) => Promise<void>;
  /** Attempts in total, including the first. Default 4. */
  readonly maxAttempts?: number;
  /** First backoff step; doubles per attempt. Default 500 ms. */
  readonly baseDelayMs?: number;
}

/**
 * Statuses worth another try with the same Idempotency-Key: no reply at all,
 * timeouts, rate limits and gateway faults. A plain 500 is not retried: the
 * contract's merge is one transaction that adds quantities, so a fault after
 * commit followed by a retry would add the lines twice unless the server
 * honours the key (open item for W4a in docs/evidence/W4/REVIEW.md).
 */
function isRetryable(status: number): boolean {
  return status === 0 || status === 408 || status === 425 || status === 429 || status === 502 || status === 503 || status === 504;
}

/** Retry-After in seconds, capped so a bad header cannot park the client. */
function retryAfterMs(response: Response): number | undefined {
  const raw = response.headers.get('retry-after');
  if (raw === null) return undefined;
  const seconds = Number(raw);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.min(seconds, 30) * 1000 : undefined;
}

/**
 * Only well-formed lines go out, capped to the contract's limits and sorted
 * so the same bag always makes the same body and key. The server re-validates
 * every line anyway (law 9).
 */
export function mergeLines(lines: readonly BagLineInput[]): MergeLine[] {
  return lines
    .filter((l) => typeof l.slug === 'string' && l.slug !== '' && typeof l.material === 'string' && Number.isInteger(l.quantity) && l.quantity > 0)
    .map(({ slug, material, quantity }) => ({ productId: slug, ...(material === '' ? {} : { variantId: material }), quantity: Math.min(quantity, MAX_LINE_QUANTITY) }))
    .sort((a, b) => (a.productId === b.productId ? (a.variantId ?? '').localeCompare(b.variantId ?? '') : a.productId.localeCompare(b.productId)))
    .slice(0, MAX_LINES);
}

/** The account bag from a 200 reply, back in the local store's shape. Malformed lines are dropped. */
export function bagFromReply(body: unknown): BagLineInput[] {
  const items = (body as { bag?: { items?: unknown } } | null)?.bag?.items;
  if (!Array.isArray(items)) return [];
  const out: BagLineInput[] = [];
  for (const item of items) {
    if (typeof item !== 'object' || item === null) continue;
    const { productId, variantId, quantity } = item as Record<string, unknown>;
    if (typeof productId !== 'string' || productId === '' || typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) continue;
    out.push({ slug: productId, material: typeof variantId === 'string' ? variantId : '', quantity });
  }
  return out;
}

/** FNV-1a 32-bit, hex. Not a security hash: it only has to tell two bags apart. */
function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * The Idempotency-Key for one person's merge of one bag. It is derived, not
 * random, so a retry, a reload or a second tab sends the same key for the
 * same bag and the server applies the merge once. A changed bag gets a new
 * key and merges its new lines.
 */
export function mergeKey(userId: string, lines: readonly MergeLine[]): string {
  return `bag-merge-${fnv1a(userId)}-${fnv1a(JSON.stringify(lines))}`;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Posts the guest bag with an Idempotency-Key, retrying network failures,
 * 408, 425, 429 and 5xx with exponential backoff (or Retry-After) and the
 * same key. Never throws.
 */
export async function mergeGuestBag(lines: readonly MergeLine[], key: string, transport: MergeTransport): Promise<MergeOutcome> {
  if (lines.length === 0) return { kind: 'empty' };
  const maxAttempts = Math.max(1, transport.maxAttempts ?? 4);
  const baseDelay = transport.baseDelayMs ?? 500;
  const sleep = transport.sleep ?? wait;
  const body = JSON.stringify({ items: lines });
  let status = 0;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    let delay = baseDelay * 2 ** (attempt - 1);
    try {
      const extra = (await transport.headers?.()) ?? {};
      const response = await transport.fetch(transport.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'idempotency-key': key, ...extra },
        body,
        ...(transport.credentials === undefined ? {} : { credentials: transport.credentials }),
      });
      status = response.status;
      if (response.ok) {
        const reply: unknown = await response.json().catch(() => null);
        return { kind: 'merged', attempts: attempt, bag: bagFromReply(reply) };
      }
      if (!isRetryable(status)) return { kind: 'failed', attempts: attempt, status, retryable: false };
      delay = retryAfterMs(response) ?? delay;
    } catch {
      status = 0;
    }
    if (attempt < maxAttempts) await sleep(delay);
  }
  return { kind: 'failed', attempts: maxAttempts, status, retryable: true };
}

/**
 * One merge per person per bag, however many times the session hook fires.
 * A second call with the same person and lines while the first is in flight
 * gets the same promise; a failure frees the key so the next sign-in or app
 * start tries again.
 */
export function createGuestBagMerger(transport: () => MergeTransport) {
  const inFlight = new Map<string, Promise<MergeOutcome>>();
  return function mergeOnce(userId: string, lines: readonly BagLineInput[]): Promise<MergeOutcome> | undefined {
    const clean = mergeLines(lines);
    if (clean.length === 0) return undefined;
    const key = mergeKey(userId, clean);
    const running = inFlight.get(key);
    if (running) return running;
    const started = mergeGuestBag(clean, key, transport()).then((outcome) => {
      if (outcome.kind !== 'merged') inFlight.delete(key);
      return outcome;
    });
    inFlight.set(key, started);
    return started;
  };
}

/**
 * What the bag should do now that the session is known. Pure, so the test
 * can walk every case.
 * - `merge`: a guest bag with lines and a signed-in person.
 * - `clear`: signed out while the bag belongs to an account, or a bag that
 *   belongs to someone else (a session that expired without a sign-out).
 * - `none`: everything else.
 */
export function bagActionFor(userId: string | null, owner: string | null, lineCount: number): 'merge' | 'clear' | 'none' {
  if (userId === null) return owner === null ? 'none' : 'clear';
  if (owner === null) return lineCount > 0 ? 'merge' : 'none';
  return owner === userId ? 'none' : 'clear';
}
