import type { Endpoint, PayloadRequest } from 'payload';
import { readRole, readUserId } from '../access/roles.ts';
import { conciergeTextAudience } from './concierge-text-audience.ts';
import { fail, json } from './http.ts';

/**
 * The concierge video avatar. A signed-in customer (Better Auth session on
 * the Payload users collection) asks for a session; Payload forwards the
 * customer id to the private avatar worker (apps/concierge-avatar) with a
 * shared secret. The worker holds the Synthesia and Gemini keys, caps
 * concurrent sessions, and returns only the browser's room URL and token.
 */
export type AvatarWorker = { url: URL; secret: string };

export function avatarWorker(env: Readonly<Record<string, string | undefined>>): AvatarWorker | undefined {
  const secret = env.ATELIER_AVATAR_WORKER_SECRET;
  // The demo switch is separate from the legacy customer rollout switch.
  const enabled = env.ATELIER_DEMO_STORE === 'true'
    ? env.ATELIER_CONCIERGE_PRIVATE_AVATAR_DEMO_ENABLED
    : env.ATELIER_CONCIERGE_AVATAR_ENABLED;
  if (enabled !== 'true' || !secret || secret.length < 32 || !env.ATELIER_AVATAR_WORKER_URL) return undefined;
  try {
    const url = new URL('/sessions', env.ATELIER_AVATAR_WORKER_URL);
    return url.protocol === 'http:' || url.protocol === 'https:' ? { url, secret } : undefined;
  } catch {
    return undefined;
  }
}

const UNAVAILABLE = 'The video concierge is unavailable right now. Try the chat instead.';

function customerOf(req: PayloadRequest): number | undefined {
  const user = req.user;
  if (user?.collection !== 'users' || readRole(user) !== 'customer') return undefined;
  const id = Number(readUserId(user));
  return Number.isSafeInteger(id) && id > 0 && id <= 2147483647 ? id : undefined;
}

function room(value: unknown): { url: string; token: string } | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { url, token } = value as Record<string, unknown>;
  return typeof url === 'string' && url.startsWith('wss://') && typeof token === 'string' && token.length > 0 && token.length < 8192
    ? { url, token }
    : undefined;
}

export function conciergeAvatarEndpoints(
  readWorker: () => AvatarWorker | undefined = () => avatarWorker(process.env),
  transport: typeof fetch = fetch,
  readEnvironment: () => NodeJS.ProcessEnv = () => process.env,
): Endpoint[] {
  const canUseAvatar = (customer: number) => {
    const env = readEnvironment();
    if (env.ATELIER_DEMO_STORE !== 'true') return true;
    return conciergeTextAudience(env)?.has(customer) === true;
  };
  return [
    {
      path: '/atelier-concierge/avatar',
      method: 'get',
      async handler(req) {
        const customer = customerOf(req);
        if (customer === undefined) return fail(401, 'Sign in as a customer first.');
        return json({ available: canUseAvatar(customer) && readWorker() !== undefined });
      },
    },
    {
      path: '/atelier-concierge/avatar',
      method: 'post',
      async handler(req) {
        const customer = customerOf(req);
        if (customer === undefined) return fail(401, 'Sign in as a customer first.');
        if (!canUseAvatar(customer)) return fail(503, UNAVAILABLE);
        const worker = readWorker();
        if (!worker) return fail(503, UNAVAILABLE);
        let response: Response;
        try {
          response = await transport(worker.url, {
            method: 'POST',
            redirect: 'error',
            cache: 'no-store',
            headers: { authorization: `Bearer ${worker.secret}`, 'content-type': 'application/json' },
            body: JSON.stringify({ customer: String(customer) }),
            signal: AbortSignal.timeout(20_000),
          });
        } catch {
          return fail(503, UNAVAILABLE);
        }
        if (response.status === 409) return fail(409, 'You already have a video call with the concierge open. End it before starting another.');
        if (response.status === 429) return fail(429, 'The video concierge is busy. Try again in a few minutes.');
        const body: unknown = response.status === 201 ? await response.json().catch(() => undefined) : undefined;
        const joined = room(body);
        if (!joined) return fail(503, UNAVAILABLE);
        return json(joined, 201);
      },
    },
  ];
}
