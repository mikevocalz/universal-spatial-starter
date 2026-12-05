import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCommerceSession } from './commerce.ts';

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };

function harness(options: { signedIn?: () => boolean; expiresInMs?: number; program?: boolean } = {}) {
  const calls: Call[] = [];
  let issued = 0;
  const fetchStub = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = Object.fromEntries(new Headers(init?.headers).entries());
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ url, method: init?.method ?? 'GET', headers, body });
    if (url.endsWith('/store/identity/session')) {
      issued += 1;
      return Response.json({ token: `medusa-${issued}`, customer_id: 'cus_1', expires_at: new Date(Date.now() + (options.expiresInMs ?? 900_000)).toISOString() });
    }
    if (url.endsWith('/store/b2b/quotes')) return Response.json({ business: { can_accept_quotes: true, po_required: true }, quotes: [] });
    if (url.endsWith('/store/b2b/invoices')) return Response.json({ invoices: [{ id: 'invoice_1' }] });
    if (url.endsWith('/store/b2b/quotes/quote_1/accept')) return Response.json({ order_id: 'order_1', replayed: false, invoice: { id: 'invoice_1' } });
    if (url.endsWith('/store/identity/cart')) return Response.json({ cart: { id: 'cart_1', items: [] } });
    if (url.endsWith('/store/identity/notification-preferences')) {
      const sms = typeof init?.body === 'string' && JSON.parse(init.body).sms === true;
      return Response.json({ preferences: { email: true, push: true, sms: { enabled: sms, phone: '+1*******309', verified: true, stopped: false } } });
    }
    if (options.program && url.endsWith('/store/identity/loyalty')) {
      return Response.json({
        program: { currency_code: 'usd', points_per_unit: 1, expiry_days: 365, min_redeem_points: 500 },
        account: {
          membership: { status: 'active', enrolled_at: '2026-12-01T00:00:00.000Z', cancelled_at: null },
          balance: 120,
          lifetime_points: 120,
          tier: null,
          next_tier: { code: 'gold', points_needed: 880 },
          expiring: { points: 120, expires_at: '2027-12-01T00:00:00.000Z' },
          history: [{ id: 'lle_1', kind: 'earn', points: 120, order_id: 'order_1', occurred_at: '2026-12-01T00:00:00.000Z', expires_at: '2027-12-01T00:00:00.000Z' }],
        },
        marketing_consent: 'none',
      });
    }
    if (options.program && url.endsWith('/store/identity/loyalty/membership')) {
      return Response.json({ membership: { status: init?.method === 'DELETE' ? 'cancelled' : 'active' } });
    }
    if (url.endsWith('/store/identity/marketing-consent')) {
      return Response.json({ marketing_consent: { status: JSON.parse(String(init?.body)).opted_in ? 'opted_in' : 'opted_out', updated_at: '2026-12-04T00:00:00.000Z' } });
    }
    if (url.endsWith('/payload-api/users/medusa-link')) return Response.json({ medusaCustomerId: 'cus_1' });
    return new Response(null, { status: 404 });
  }) as typeof fetch;
  const session = createCommerceSession({
    medusaURL: 'https://commerce.test/',
    publishableKey: 'pk_test',
    payloadURL: 'https://atelier.test',
    fetch: fetchStub,
    auth: {
      sessionJwt: async () => ((options.signedIn ?? (() => true))() ? { ok: true, data: 'better-auth-jwt' } : { ok: false, error: { code: 'UNAUTHORIZED', message: 'no session' } as never }),
      sessionHeaders: async () => ({ authorization: 'Bearer native-session', origin: 'spatialstarter://' }),
    },
  });
  return { calls, session };
}

describe('createCommerceSession', () => {
  it('signs in with the Better Auth JWT, links the customer on Payload and hands over the guest cart', async () => {
    const { calls, session } = harness();
    const result = await session.signIn('cart_guest');
    assert.equal(result.ok, true);
    assert.deepEqual(
      calls.map((c) => `${c.method} ${new URL(c.url).pathname}`),
      ['POST /store/identity/session', 'POST /payload-api/users/medusa-link', 'POST /store/identity/cart'],
    );
    assert.deepEqual(calls[0]!.body, { token: 'better-auth-jwt' });
    assert.equal(calls[0]!.headers['x-publishable-api-key'], 'pk_test');
    assert.deepEqual(calls[1]!.body, { token: 'medusa-1' });
    assert.equal(calls[1]!.headers.authorization, 'Bearer native-session');
    assert.deepEqual(calls[2]!.body, { cart_id: 'cart_guest' });
    assert.equal(calls[2]!.headers.authorization, 'Bearer medusa-1');
  });

  it('reuses the Medusa token until it is close to expiry, then renews it', async () => {
    const fresh = harness();
    await fresh.session.signIn();
    assert.deepEqual(await fresh.session.token(), { ok: true, data: 'medusa-1' });

    // A token with under a minute left is exchanged again on every use.
    const short = harness({ expiresInMs: 30_000 });
    await short.session.signIn();
    const before = short.calls.filter((c) => c.url.endsWith('/store/identity/session')).length;
    await short.session.token();
    assert.equal(short.calls.filter((c) => c.url.endsWith('/store/identity/session')).length, before + 1);
  });

  it('ends the Medusa session once Better Auth says the person is signed out', async () => {
    let signedIn = true;
    const { session } = harness({ signedIn: () => signedIn, expiresInMs: 30_000 });
    await session.signIn();
    signedIn = false;
    assert.deepEqual(await session.token(), { ok: false, reason: 'signed-out' });
    assert.deepEqual(await session.cart(), { ok: false, reason: 'signed-out' });
  });

  it('reads and changes order update choices with the Medusa customer token', async () => {
    const { calls, session } = harness();
    const read = await session.notificationPreferences();
    assert.deepEqual(read, { ok: true, data: { email: true, push: true, sms: { enabled: false, phone: '+1*******309', verified: true, stopped: false } } });
    const changed = await session.notificationPreferences({ sms: true });
    assert.equal(changed.ok && changed.data.sms.enabled, true);
    const posted = calls.filter((c) => c.url.endsWith('/notification-preferences'));
    assert.deepEqual(posted.map((c) => c.method), ['GET', 'POST']);
    assert.deepEqual(posted[1]!.body, { sms: true });
    assert.equal(posted[1]!.headers.authorization, 'Bearer medusa-1');
  });

  it('reads rewards, and answers null when the store runs no rewards program', async () => {
    const withProgram = harness({ program: true });
    const read = await withProgram.session.rewards();
    assert.equal(read.ok && read.data?.account.balance, 120);
    const call = withProgram.calls.find((c) => c.url.endsWith('/store/identity/loyalty'));
    assert.equal(call?.headers.authorization, 'Bearer medusa-1');
    assert.equal(call?.headers['x-publishable-api-key'], 'pk_test');

    const without = harness();
    assert.deepEqual(await without.session.rewards(), { ok: true, data: null });
    // A 404 anywhere else is still a failure.
    assert.deepEqual(await without.session.rewardsMembership(true), { ok: false, reason: 'unavailable' });
  });

  it('joins and leaves the program and records the marketing choice', async () => {
    const { calls, session } = harness({ program: true });
    assert.deepEqual(await session.rewardsMembership(true), { ok: true, data: { status: 'active' } });
    assert.deepEqual(await session.rewardsMembership(false), { ok: true, data: { status: 'cancelled' } });
    assert.deepEqual(calls.filter((c) => c.url.endsWith('/membership')).map((c) => c.method), ['POST', 'DELETE']);
    assert.deepEqual(await session.marketingConsent(true), { ok: true, data: { status: 'opted_in' } });
    assert.deepEqual(calls.find((c) => c.url.endsWith('/marketing-consent'))?.body, { opted_in: true });
  });

  it('forgets the token on sign-out', async () => {
    const { calls, session } = harness();
    await session.signIn();
    session.signOut();
    await session.token();
    assert.equal(calls.filter((c) => c.url.endsWith('/store/identity/session')).length, 2);
  });
});

describe('business account checkout', () => {
  it('authenticates quote and invoice reads; sends only the requested PO or a recovery-only flag', async () => {
    const { session, calls } = harness();
    assert.deepEqual(await session.businessQuotes(), { ok: true, data: { business: { can_accept_quotes: true, po_required: true }, quotes: [] } });
    assert.equal((await session.businessInvoices()).ok, true);
    assert.equal((await session.acceptBusinessQuote('quote_1', 'PO-123')).ok, true);
    assert.equal((await session.acceptBusinessQuote('quote_1', 'PO-ignored', true)).ok, true);
    const routes = calls.slice(1);
    assert.equal(routes.length, 4);
    assert.ok(routes.every((c) => c.headers.authorization === 'Bearer medusa-1'));
    assert.deepEqual(routes.map((c) => c.body), [undefined, undefined, { po_number: 'PO-123' }, { recover_only: true }]);
  });

  it('does not call any B2B route without a signed-in customer', async () => {
    const { session, calls } = harness({ signedIn: () => false });
    assert.deepEqual(await session.businessQuotes(), { ok: false, reason: 'signed-out' });
    assert.deepEqual(await session.businessInvoices(), { ok: false, reason: 'signed-out' });
    assert.deepEqual(await session.acceptBusinessQuote('quote_1'), { ok: false, reason: 'signed-out' });
    assert.deepEqual(calls, []);
  });
});
