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
  /**
   * The server applied the lines. `bag` is the account bag from the reply, or
   * `null` when a 2xx arrived without a readable bag: the merge still happened,
   * so the caller keeps its own lines as the account bag rather than erasing
   * them or posting them again.
   */
  | { kind: 'merged'; attempts: number; bag: readonly BagLineInput[] | null }
  /** Stopped because the session changed: the lines must not go out under someone else's session. */
  | { kind: 'cancelled'; attempts: number }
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
  /**
   * Checked before every attempt: false once the person who signed in has
   * signed out or someone else has signed in, so a retry never carries one
   * person's bag under another person's session.
   */
  readonly stillCurrent?: () => boolean;
}

/**
 * Statuses retried in the same run: refusals the server sends before it
 * applies anything (request timeout, too early, rate limited, unavailable).
 * The contract's merge is one transaction that adds quantities, so a reply
 * that may come after a commit (no reply at all, a timeout here, 500, 502,
 * 504) is never retried blind: a lost reply after commit would add the lines
 * twice. Those end the run as `failed`; the guest bag stays, and the next
 * sign-in or app start posts it again with the same Idempotency-Key, which is
 * safe once the server dedupes on it (open item for W4a, docs/evidence/W4/REVIEW.md).
 */
function isRetryable(status: number): boolean {
  return status === 408 || status === 425 || status === 429 || status === 503;
}

/** No reply within this long is treated as a lost reply. */
const REQUEST_TIMEOUT_MS = 15_000;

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
export function bagFromReply(body: unknown): BagLineInput[] | null {
  const items = (body as { bag?: { items?: unknown } } | null)?.bag?.items;
  if (!Array.isArray(items)) return null;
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
export function bagFingerprint(lines: readonly MergeLine[]): string {
  const text = JSON.stringify(lines);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/** The merge the device owes the server: one Idempotency-Key per guest bag. */
export interface PendingMerge {
  readonly key: string;
  readonly userId: string;
  readonly fingerprint: string;
}

/**
 * The Idempotency-Key for this sign-in's merge. A random key is minted for a
 * guest bag and kept (in the bag store) until the merge succeeds, so a retry
 * after a lost reply, a reload or the next app start sends the same key for
 * the same lines. A different person, or a bag whose lines changed, gets a
 * new key: the server must never answer it with an earlier merge's reply.
 */
export function pendingMergeFor(userId: string, lines: readonly MergeLine[], previous: PendingMerge | null, mint: () => string): PendingMerge {
  const fingerprint = bagFingerprint(lines);
  if (previous && previous.userId === userId && previous.fingerprint === fingerprint) return previous;
  return { key: `bag-merge-${mint()}`, userId, fingerprint };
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
    if (transport.stillCurrent && !transport.stillCurrent()) return { kind: 'cancelled', attempts: attempt - 1 };
    let delay = baseDelay * 2 ** (attempt - 1);
    try {
      const extra = (await transport.headers?.()) ?? {};
      const response = await transport.fetch(transport.url, {
        method: 'POST',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: { 'content-type': 'application/json', 'idempotency-key': key, ...extra },
        body,
        ...(transport.credentials === undefined ? {} : { credentials: transport.credentials }),
      });
      status = response.status;
      if (response.ok) {
        const reply: unknown = await response.json().catch(() => null);
        return { kind: 'merged', attempts: attempt, bag: bagFromReply(reply) };
      }
      if (!isRetryable(status)) return { kind: 'failed', attempts: attempt, status, retryable: status === 0 || status >= 500 };
      delay = retryAfterMs(response) ?? delay;
    } catch {
      // No reply (network drop or timeout): the server may have committed.
      return { kind: 'failed', attempts: attempt, status: 0, retryable: true };
    }
    if (attempt < maxAttempts) await sleep(delay);
  }
  return { kind: 'failed', attempts: maxAttempts, status, retryable: true };
}

/**
 * Collapses calls for the same key while one is in flight (the session hook
 * can fire twice for one sign-in). Once it settles the key is forgotten, so a
 * later sign-in with a new guest bag always posts.
 */
export function createGuestBagMerger(transport: () => MergeTransport) {
  const inFlight = new Map<string, Promise<MergeOutcome>>();
  return function mergeOnce(lines: readonly MergeLine[], key: string): Promise<MergeOutcome> | undefined {
    if (lines.length === 0) return undefined;
    const running = inFlight.get(key);
    if (running) return running;
    const started = mergeGuestBag(lines, key, transport()).finally(() => inFlight.delete(key));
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
 * - `claim`: a signed-in person and an empty guest bag (the bag becomes theirs).
 * - `none`: everything else.
 */
export function bagActionFor(userId: string | null, owner: string | null, lineCount: number): 'merge' | 'claim' | 'clear' | 'none' {
  if (userId === null) return owner === null ? 'none' : 'clear';
  // An empty guest bag still becomes this person's, so pieces added while
  // signed in are emptied at sign-out and never merge into someone else's bag.
  if (owner === null) return lineCount > 0 ? 'merge' : 'claim';
  return owner === userId ? 'none' : 'clear';
}

/**
 * The bag after a merge reply. Edits made while the request was in flight
 * (a piece added, a quantity changed) are laid over the account bag instead
 * of being thrown away; `null` (an unreadable reply) keeps the current lines.
 */
export function bagAfterMerge(
  accountBag: readonly BagLineInput[] | null,
  sent: readonly BagLineInput[],
  current: readonly BagLineInput[],
): BagLineInput[] {
  if (accountBag === null) return [...current];
  const key = (l: BagLineInput) => `${l.slug}\u0000${l.material}`;
  const before = new Map(sent.map((l) => [key(l), l.quantity]));
  const out = new Map(accountBag.map((l) => [key(l), { ...l }]));
  for (const line of current) {
    if (before.get(key(line)) === line.quantity) continue;
    out.set(key(line), { ...line });
  }
  return [...out.values()];
}
