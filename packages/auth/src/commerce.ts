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

/**
 * The signed-in customer's rewards at this store
 * (apps/medusa/src/api/store/identity/loyalty/route.ts). Dates are ISO
 * strings. `marketing_consent` is the separate marketing opt-in; order
 * updates never depend on it.
 */
export interface Rewards {
  program: { currency_code: string; points_per_unit: number; expiry_days: number | null; min_redeem_points: number };
  account: {
    membership: { status: 'active' | 'cancelled' | 'none'; enrolled_at: string | null; cancelled_at: string | null };
    balance: number;
    lifetime_points: number;
    tier: string | null;
    next_tier: { code: string; points_needed: number } | null;
    expiring: { points: number; expires_at: string } | null;
    history: RewardsEntry[];
  };
  marketing_consent: 'opted_in' | 'opted_out' | 'none';
}

export interface RewardsEntry {
  id: string;
  kind: 'earn' | 'reversal' | 'redeem' | 'release' | 'expiry' | 'adjust' | 'forfeit';
  points: number;
  order_id: string | null;
  occurred_at: string;
  expires_at: string | null;
}


export type BusinessPaymentTerms = 'prepaid' | 'net_15' | 'net_30' | 'net_60';
export type BusinessQuote = {
  id: string;
  currency_code: string;
  lines: { item_id: string; title?: string; quantity: number; unit_price: number }[];
  agreed_subtotal: number;
  payment_terms: BusinessPaymentTerms;
  expires_at: string;
  status: 'issued' | 'converted' | 'withdrawn';
  po_number: string | null;
};
export type BusinessInvoice = {
  id: string;
  number: string;
  currency_code: string;
  amount: number;
  due_at: string;
  po_number: string | null;
};
export type BusinessPurchases = {
  business: { can_accept_quotes: boolean; po_required: boolean } | null;
  quotes: BusinessQuote[];
};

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

  /** `missing: true` turns a 404 into `{ ok: true, data: undefined }` for reads where "none" is an answer. */
  async function medusaCall<T>(path: string, init: { method: 'GET'; missing: true }): Promise<CommerceResult<T | undefined>>;
  async function medusaCall<T>(path: string, init: { method: 'GET' | 'POST' | 'DELETE'; body?: unknown }): Promise<CommerceResult<T>>;
  async function medusaCall<T>(path: string, init: { method: 'GET' | 'POST' | 'DELETE'; body?: unknown; missing?: true }): Promise<CommerceResult<T | undefined>> {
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
      if (response.status === 404 && init.missing) return { ok: true, data: undefined };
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

  /**
   * This store's rewards for the signed-in customer, or `null` when the
   * store runs no rewards program (Medusa answers 404).
   */
  async function rewards(): Promise<CommerceResult<Rewards | null>> {
    const reply = await medusaCall<Rewards>('/store/identity/loyalty', { method: 'GET', missing: true });
    return reply.ok ? { ok: true, data: reply.data ?? null } : reply;
  }

  /** Join (`true`) or leave (`false`) the rewards program. Leaving forfeits the balance. */
  async function rewardsMembership(join: boolean): Promise<CommerceResult<{ status: 'active' | 'cancelled' }>> {
    const reply = await medusaCall<{ membership: { status: 'active' | 'cancelled' } }>('/store/identity/loyalty/membership', { method: join ? 'POST' : 'DELETE' });
    return reply.ok ? { ok: true, data: reply.data.membership } : reply;
  }

  /** Record the marketing opt-in or opt-out for this store. */
  async function marketingConsent(optedIn: boolean): Promise<CommerceResult<{ status: 'opted_in' | 'opted_out' }>> {
    const reply = await medusaCall<{ marketing_consent: { status: 'opted_in' | 'opted_out' } }>('/store/identity/marketing-consent', { method: 'POST', body: { opted_in: optedIn } });
    return reply.ok ? { ok: true, data: { status: reply.data.marketing_consent.status } } : reply;
  }

  async function businessQuotes(): Promise<CommerceResult<BusinessPurchases | null>> {
    const result = await medusaCall<BusinessPurchases>('/store/b2b/quotes', { method: 'GET', missing: true });
    return result.ok ? { ok: true, data: result.data ?? null } : result;
  }

  async function businessInvoices(): Promise<CommerceResult<{ invoices: (BusinessInvoice & { paid: number; balance: number; status: string })[] }>> {
    return medusaCall('/store/b2b/invoices', { method: 'GET' });
  }

  async function acceptBusinessQuote(quoteId: string, poNumber?: string, recoverOnly = false): Promise<CommerceResult<{ order_id: string; replayed: boolean; invoice: BusinessInvoice }>> {
    return medusaCall(`/store/b2b/quotes/${encodeURIComponent(quoteId)}/accept`, {
      method: 'POST',
      body: recoverOnly ? { recover_only: true } : poNumber === undefined ? {} : { po_number: poNumber },
    });
  }

  /** Forget the Medusa session. Call it with Better Auth's signOut. */
  function signOut(): void {
    session = null;
  }

  return { signIn, cart, token, notificationPreferences, rewards, rewardsMembership, marketingConsent, businessQuotes, businessInvoices, acceptBusinessQuote, signOut };
}

export type CommerceSession = ReturnType<typeof createCommerceSession>;
