// The Medusa side of signing in (prompt 3 M2, "One identity"). Web and
// native share it. The person signs in once, through Better Auth; this turns
// that session into a Medusa customer session:
//
// 1. `GET /payload-api/auth/token` gives a 15-minute Better Auth JWT.
// 2. `POST /store/identity/session` on Medusa exchanges it for a Medusa
//    customer token that expires with it (apps/medusa/src/identity/session.ts).
// 3. `POST /payload-api/users/medusa-link` records the customer id on the
//    Payload user (packages/payload/src/commerce/link.ts).
// 4. `POST /store/identity/cart` hands over the guest cart, if any, and
//    returns the customer's bag (apps/medusa/src/identity/cart.ts).
//
// The Medusa token lives in memory only. When it is about to expire it is
// renewed from a fresh Better Auth JWT; once Better Auth says the person is
// signed out, renewal fails and the Medusa session is gone with it.
import type { AuthDataResult } from './AuthResult.ts';
import { PAYLOAD_API_PATH } from './paths.ts';

/** Renew this long before the Medusa token expires. */
const RENEW_MARGIN_MS = 60_000;

export interface CommerceSessionOptions {
  /** Medusa's origin, for example https://commerce.atelier.example. */
  medusaURL: string;
  /** The channel's publishable key (pk_...), public by design. */
  publishableKey: string;
  /** Origin of the host that serves `/payload-api`. */
  payloadURL: string;
  /** From `createAuth`: the Better Auth JWT and the headers that carry the session to Payload. */
  auth: {
    sessionJwt(): Promise<AuthDataResult<string>>;
    sessionHeaders(): Promise<Record<string, string>>;
  };
  fetch?: typeof fetch;
  /** Web sends the Better Auth cookie to Payload; native sends the bearer token in sessionHeaders. */
  credentials?: RequestCredentials;
}

export interface CommerceCart {
  id: string;
  items: { id: string; variant_id: string | null; quantity: number }[];
  [field: string]: unknown;
}

/**
 * The signed-in customer's order update choices
 * (apps/medusa/src/api/store/identity/notification-preferences/route.ts).
 * SMS can be turned on only for a phone number Better Auth has verified;
 * `stopped` means the phone replied STOP and must send START first.
 */
export interface NotificationPreferences {
  email: boolean;
  push: boolean;
  sms: { enabled: boolean; phone: string | null; verified: boolean; stopped: boolean };
}

export type NotificationPreferenceChange = Partial<{ email: boolean; push: boolean; sms: boolean }>;

export type CommerceFailure = 'signed-out' | 'refused' | 'unavailable';

export type CommerceResult<T> = { ok: true; data: T } | { ok: false; reason: CommerceFailure };

type Session = { token: string; customerId: string; expiresAt: number };

export function createCommerceSession(options: CommerceSessionOptions) {
  const fetchImpl = options.fetch ?? fetch;
  const medusa = options.medusaURL.replace(/\/$/, '');
  const payload = options.payloadURL.replace(/\/$/, '');
  let session: Session | null = null;
  let pending: Promise<CommerceResult<Session>> | null = null;

  async function exchange(): Promise<CommerceResult<Session>> {
    const jwt = await options.auth.sessionJwt();
    if (!jwt.ok) {
      session = null;
      return { ok: false, reason: 'signed-out' };
    }
    let response: Response;
    try {
      response = await fetchImpl(`${medusa}/store/identity/session`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-publishable-api-key': options.publishableKey },
        body: JSON.stringify({ token: jwt.data }),
        credentials: 'omit',
      });
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
    if (response.status === 401) {
      session = null;
      return { ok: false, reason: 'refused' };
    }
    if (!response.ok) return { ok: false, reason: 'unavailable' };
    const body = (await response.json()) as { token: string; customer_id: string; expires_at: string };
    session = { token: body.token, customerId: body.customer_id, expiresAt: Date.parse(body.expires_at) };
    return { ok: true, data: session };
  }

  /** One exchange at a time, so a burst of calls renews once. */
  function renew(): Promise<CommerceResult<Session>> {
    pending ??= exchange().finally(() => (pending = null));
    return pending;
  }

  /** The Medusa customer token, renewed when close to expiry. */
  async function token(): Promise<CommerceResult<string>> {
    const current = session !== null && session.expiresAt - Date.now() > RENEW_MARGIN_MS ? session : null;
    if (current !== null) return { ok: true, data: current.token };
    const renewed = await renew();
    return renewed.ok ? { ok: true, data: renewed.data.token } : renewed;
  }

  async function medusaCall<T>(path: string, init: { method: 'GET' | 'POST'; body?: unknown }): Promise<CommerceResult<T>> {
    const bearer = await token();
    if (!bearer.ok) return bearer;
    try {
      const response = await fetchImpl(`${medusa}${path}`, {
        method: init.method,
        headers: {
          'x-publishable-api-key': options.publishableKey,
          authorization: `Bearer ${bearer.data}`,
          ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
        credentials: 'omit',
      });
      if (response.status === 401) return { ok: false, reason: 'refused' };
      if (!response.ok) return { ok: false, reason: 'unavailable' };
      return { ok: true, data: (await response.json()) as T };
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
  }

  /** Records the customer id on the Payload user. Best effort: the next sign-in tries again. */
  async function link(medusaToken: string): Promise<void> {
    try {
      await fetchImpl(`${payload}${PAYLOAD_API_PATH}/users/medusa-link`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(await options.auth.sessionHeaders()) },
        body: JSON.stringify({ token: medusaToken }),
        credentials: options.credentials ?? 'include',
      });
    } catch {
      // Payload unreachable: shopping still works; the link is retried next sign-in.
    }
  }

  /**
   * Right after a Better Auth sign-in: start the Medusa session, link it on
   * Payload, and move the guest cart over. The caller forgets its guest cart
   * id on `ok`.
   */
  async function signIn(guestCartId?: string): Promise<CommerceResult<{ customerId: string; cart: CommerceCart | null }>> {
    const started = await renew();
    if (!started.ok) return started;
    await link(started.data.token);
    const cart = await medusaCall<{ cart: CommerceCart | null }>('/store/identity/cart', {
      method: 'POST',
      body: guestCartId === undefined ? {} : { cart_id: guestCartId },
    });
    if (!cart.ok) return cart;
    return { ok: true, data: { customerId: started.data.customerId, cart: cart.data.cart } };
  }

  /** The customer's bag, the same one on every device. */
  async function cart(): Promise<CommerceResult<CommerceCart | null>> {
    const reply = await medusaCall<{ cart: CommerceCart | null }>('/store/identity/cart', { method: 'GET' });
    return reply.ok ? { ok: true, data: reply.data.cart } : reply;
  }

  async function notificationPreferences(change?: NotificationPreferenceChange): Promise<CommerceResult<NotificationPreferences>> {
    const reply = await medusaCall<{ preferences: NotificationPreferences }>(
      '/store/identity/notification-preferences',
      change === undefined ? { method: 'GET' } : { method: 'POST', body: change },
    );
    return reply.ok ? { ok: true, data: reply.data.preferences } : reply;
  }

  /** Forget the Medusa session. Call it with Better Auth's signOut. */
  function signOut(): void {
    session = null;
  }

  return { signIn, cart, token, notificationPreferences, signOut };
}

export type CommerceSession = ReturnType<typeof createCommerceSession>;
