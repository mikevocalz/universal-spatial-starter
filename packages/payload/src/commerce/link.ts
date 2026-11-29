// `POST /payload-api/users/medusa-link` { token }: records the Medusa customer
// id on the signed-in Payload user (prompt 3 M2: "the Medusa customer id on
// the Payload user").
//
// The client sends the Medusa customer token it got from
// POST /store/identity/session. Payload never trusts the id the client could
// claim: it asks Medusa which Better Auth user that token belongs to
// (GET /store/identity/me, apps/medusa/src/api/store/identity/me/route.ts)
// and writes only when the answer is the session's own user. The Medusa URL
// comes from server configuration, never from the request.
import type { Endpoint, PayloadRequest } from 'payload';
import { readUserId } from '../access/roles.ts';
import { clean, type Env } from '../env.ts';

const PRIVATE = { 'Cache-Control': 'private, no-store' } as const;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: PRIVATE });

export interface MedusaLinkEnv {
  /** Medusa's server URL, for example https://commerce.atelier.example. */
  backendUrl: string;
  /** A publishable key; Medusa's /store routes refuse requests without one. Public by design. */
  publishableKey: string;
}

/** Both values, or `undefined` when this deployment has no Medusa yet. */
export function readMedusaLinkEnv(env: Env): MedusaLinkEnv | undefined {
  const backendUrl = clean(env.MEDUSA_BACKEND_URL);
  const publishableKey = clean(env.MEDUSA_PUBLISHABLE_KEY);
  if (backendUrl === undefined || publishableKey === undefined) return undefined;
  const url = new URL(backendUrl);
  const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(url.hostname);
  // The customer's Medusa token travels on this call, so only https leaves the machine.
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) throw new Error('MEDUSA_BACKEND_URL must be https (plain http only on localhost).');
  return { backendUrl: url.origin, publishableKey };
}

export type MedusaIdentity = { customer_id: string; better_auth_user_id: string };

/** Asks Medusa who a customer token belongs to. `undefined` for any refusal or malformed answer. */
export async function fetchMedusaIdentity(env: MedusaLinkEnv, token: string, fetchImpl: typeof fetch = fetch): Promise<MedusaIdentity | undefined> {
  const response = await fetchImpl(`${env.backendUrl}/store/identity/me`, {
    headers: { authorization: `Bearer ${token}`, 'x-publishable-api-key': env.publishableKey, accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) return undefined;
  const body = (await response.json()) as Partial<MedusaIdentity>;
  if (typeof body.customer_id !== 'string' || !/^cus_[0-9A-Za-z]{10,40}$/.test(body.customer_id)) return undefined;
  if (typeof body.better_auth_user_id !== 'string') return undefined;
  return { customer_id: body.customer_id, better_auth_user_id: body.better_auth_user_id };
}

async function readToken(req: PayloadRequest): Promise<string | undefined> {
  if (Number(req.headers.get('content-length') ?? '0') > 8192) return undefined;
  try {
    const body = (await req.json?.()) as { token?: unknown } | undefined;
    const token = body?.token;
    return typeof token === 'string' && token.length > 0 && token.length <= 4096 ? token : undefined;
  } catch {
    return undefined;
  }
}

export function medusaLinkEndpoint(options: { env?: Env; fetchImpl?: typeof fetch } = {}): Endpoint {
  return {
    path: '/medusa-link',
    method: 'post',
    handler: async (req) => {
      const userId = readUserId(req.user);
      if (userId === undefined) return json({ errors: [{ message: 'Sign in first.' }] }, 401);
      let env: MedusaLinkEnv | undefined;
      try {
        env = readMedusaLinkEnv(options.env ?? process.env);
      } catch (error) {
        // A misconfigured URL (for example plain http to a remote host): never call it.
        req.payload.logger.error({ err: error }, 'medusa-link: MEDUSA_BACKEND_URL is not usable');
      }
      if (env === undefined) return json({ errors: [{ message: 'The store is not connected.' }] }, 503);
      const token = await readToken(req);
      if (token === undefined) return json({ errors: [{ message: 'The body must be { "token": "<Medusa customer token>" }.' }] }, 400);

      let identity: MedusaIdentity | undefined;
      try {
        identity = await fetchMedusaIdentity(env, token, options.fetchImpl);
      } catch (error) {
        req.payload.logger.warn({ err: error }, 'medusa-link: Medusa did not answer');
        return json({ errors: [{ message: 'The store did not answer. Try again.' }] }, 502);
      }
      // A token for someone else's customer, or no valid token at all, gets
      // the same answer, so the endpoint reveals nothing about other accounts.
      if (identity === undefined || identity.better_auth_user_id !== String(userId)) {
        return json({ errors: [{ message: 'That store session is not yours.' }] }, 403);
      }

      const user = await req.payload.findByID({ collection: 'users', id: userId, depth: 0, overrideAccess: true, req });
      if (user.medusaCustomerId !== identity.customer_id) {
        // overrideAccess: the field is closed to every REST write
        // (collections/Users.ts); the owner was proven above.
        await req.payload.update({ collection: 'users', id: userId, data: { medusaCustomerId: identity.customer_id }, depth: 0, overrideAccess: true, req });
      }
      return json({ medusaCustomerId: identity.customer_id });
    },
  };
}
