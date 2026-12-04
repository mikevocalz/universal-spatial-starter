import { createHmac, timingSafeEqual } from 'node:crypto';

const DOMAIN = 'atelier-concierge-worker:v1';
const MAX_SECONDS = 60;
const ID = /^[A-Za-z0-9_-]{1,96}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]+$/;
const TOOLS = ['catalog-read', 'booking-read', 'order-read', 'handoff'] as const;
type Tool = (typeof TOOLS)[number];
type Scope = {
  tenant: string; customer: string; conversation: string; lease: string;
  room: string; worker: string; mode: 'voice' | 'video'; tools: Tool[];
};
type Claims = Scope & { issued: number; expires: number };
type KeyRing = { current: string; keys: ReadonlyMap<string, Uint8Array> };

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}
function sign(secret: Uint8Array, head: string, body: string): Buffer {
  return createHmac('sha256', secret).update(DOMAIN + ':' + head + '.' + body).digest();
}
const validId = (value: unknown): value is string => typeof value === 'string' && ID.test(value);

function validFields(input: Claims): boolean {
  return Boolean(input && validId(input.tenant) && validId(input.customer) && validId(input.conversation) &&
    UUID.test(input.lease) && validId(input.room) && validId(input.worker) &&
    (input.mode === 'voice' || input.mode === 'video') && Array.isArray(input.tools) && input.tools.length <= TOOLS.length &&
    new Set(input.tools).size === input.tools.length && input.tools.every((tool) => TOOLS.includes(tool)) &&
    Number.isSafeInteger(input.issued) && Number.isSafeInteger(input.expires) && input.issued >= 0 &&
    input.expires > input.issued && input.expires <= input.issued + MAX_SECONDS);
}

function acceptedKey(ring: KeyRing, kid: string): Uint8Array | undefined {
  if (!validId(kid)) return undefined;
  const key = ring.keys.get(kid);
  return key && key.length >= 32 ? key : undefined;
}

/** Server-to-server only. Caller uses a server authorized scope, never
 * client/model arguments. Grants expire no later than the budgeted lease. */
export function issueConciergeGrant(ring: KeyRing, scope: Scope, now: number, leaseExpiry: number): string {
  const secret = acceptedKey(ring, ring.current);
  const { tenant, customer, conversation, lease, room, worker, mode, tools } = scope;
  const claims: Claims = { tenant, customer, conversation, lease, room, worker, mode, tools, issued: now, expires: Math.min(now + MAX_SECONDS, leaseExpiry) };
  if (!secret || !Number.isSafeInteger(leaseExpiry) || !validFields(claims)) throw new Error('Cannot issue concierge worker grant');
  const body = encode(claims);
  return ring.current + '.' + body + '.' + sign(secret, ring.current, body).toString('base64url');
}

/** The transport authenticates the worker identity independently. A verified
 * signature alone does NOT permit a provider call: claim the exact unsettled
 * lease transactionally to make replays harmless. */
export function verifyConciergeGrant(ring: KeyRing, token: string, expectedWorker: string, now: number): Claims | null {
  if (!Number.isSafeInteger(now) || now < 0 || !validId(expectedWorker) || token.length > 2048) return null;
  const [kid, body, signature, extra] = token.split('.');
  if (!kid || !body || !signature || extra !== undefined || !TOKEN.test(body) || !TOKEN.test(signature)) return null;
  const secret = acceptedKey(ring, kid);
  if (!secret) return null;
  const received = Buffer.from(signature, 'base64url');
  const expected = sign(secret, kid, body);
  if (received.length !== expected.length || received.toString('base64url') !== signature || !timingSafeEqual(received, expected)) return null;
  let claims: Claims;
  try {
    const value = Buffer.from(body, 'base64url');
    if (value.toString('base64url') !== body) return null;
    claims = JSON.parse(value.toString('utf8')) as Claims;
  } catch { return null; }
  if (!validFields(claims) || claims.worker !== expectedWorker || now < claims.issued || now >= claims.expires) return null;
  return claims;
}
