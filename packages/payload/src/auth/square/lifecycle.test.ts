import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createSquareTokenCipher } from './crypto.ts';
import { createSquareMerchantService, REFRESH_INTERVAL_MS } from './service.ts';
import { createSquareWebhookHandler } from './webhook.ts';
import { squareReadScopes } from './oauth.ts';
import type { PendingGrant, SquareConnection, SquareConnectionStore } from './store.ts';

const config = { environment: 'sandbox', clientId: 'app-test', clientSecret: 'test-secret',
  redirectUri: 'http://localhost:3000/api/auth/square/callback', allowedScopes: squareReadScopes } as const;
const actor = { organizationId: 'org-a', userId: 'user-a', sessionId: 'session-a' };
const token = { access_token: 'token-a', refresh_token: 'refresh-a', merchant_id: 'merchant-a', expires_at: '2027-01-15T00:00:00Z' };

function fixture() {
  const pending = new Map<string, PendingGrant>();
  const connections = new Map<string, SquareConnection>();
  const events = new Map<string, { eventId: string; merchantId: string; createdAt: Date }>();
  const store: SquareConnectionStore = {
    namespace: JSON.stringify([config.environment, config.clientId]),
    async begin(g) { pending.set(g.digest, g); },
    async consume(input) {
      const g = pending.get(input.digest);
      if (!g || g.userId !== input.userId || g.sessionId !== input.sessionId || g.expiresAt <= input.now) return null;
      pending.delete(input.digest); return g;
    },
    async connect(c, grantStartedAt = c.authorizedAt) {
      const prior = connections.get(c.organizationId);
      if (prior && ((prior.consentIntentAt ?? prior.authorizedAt) >= grantStartedAt || prior.authorizedAt >= c.authorizedAt)) throw new Error('Square connection changed; restart authorization');
      if ([...events.values()].some((event) => event.merchantId === c.merchantId && event.createdAt >= c.authorizedAt)) throw new Error('Square authorization revoked; reconnect');
      if ([...connections.values()].some((x) => x.merchantId === c.merchantId && x.organizationId !== c.organizationId)) throw new Error('Merchant already linked');
      connections.set(c.organizationId, { ...c, consentIntentAt: grantStartedAt });
    },
    async get(id) { return connections.get(id) ?? null; },
    async mutate(id, update) {
      const existing = connections.get(id);
      if (!existing) return null;
      const next = await update(existing);
      if (next) connections.set(id, next);
      return next ?? existing;
    },
    async listDue(_now, refreshedBefore, expiresBefore, limit, afterOrganizationId) {
      return [...connections.values()].filter((x) => x.state === 'active' && (x.refreshedAt <= refreshedBefore || x.expiresAt <= expiresBefore))
        .map((x) => x.organizationId).sort().filter((id) => afterOrganizationId === undefined || id > afterOrganizationId).slice(0, limit);
    },
    async purgeExpiredGrants(now) {
      for (const [key, grant] of pending) if (grant.expiresAt <= now) pending.delete(key);
    },
    async health(input) {
      const all = [...connections.values()];
      const active = all.filter((c) => c.state === 'active');
      return {
        active: active.length,
        disconnected: all.filter((c) => c.state === 'disconnected').length,
        revoked: all.filter((c) => c.state === 'revoked').length,
        refreshDue: active.filter((c) => c.refreshedAt <= input.refreshedBefore || c.expiresAt <= input.expiresBefore).length,
        renewalOverdue: active.filter((c) => c.refreshedAt <= input.overdueBefore).length,
        expired: active.filter((c) => c.expiresAt <= input.now).length,
        pendingGrants: [...pending.values()].filter((g) => g.expiresAt > input.now).length,
        lastRevocationReceivedAt: events.size ? input.now : null,
      };
    },
    async recordRevocation(e) {
      if (events.has(e.eventId)) return false;
      events.set(e.eventId, e);
      for (const c of connections.values()) {
        if (c.merchantId === e.merchantId && c.authorizedAt <= e.createdAt && c.state === 'active') {
          connections.set(c.organizationId, { ...c, state: 'revoked', token: null });
        }
      }
      return true;
    },
  };
  let now = new Date('2026-12-01T00:00:00Z');
  let permitted = true;
  let refreshCount = 0;
  let refreshFails = false;
  let inspectedMerchant = token.merchant_id;
  let omitRefreshToken = false;
  let revokeStatus = 200;
  const failures: string[] = [];
  const request: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, 'https://connect.squareupsandbox.com');
    if (url.pathname === '/oauth2/token') {
      const body = JSON.parse(String(init?.body));
      if (body.grant_type === 'refresh_token') {
        refreshCount++;
        if (refreshFails) return Response.json({ errors: [{ code: 'UNAUTHORIZED' }] }, { status: 401 });
        if (omitRefreshToken) return Response.json({ ...token, access_token: 'token-b', refresh_token: undefined });
      }
      return Response.json(token);
    }
    if (url.pathname === '/oauth2/token/status') {
      return Response.json({ client_id: config.clientId, merchant_id: inspectedMerchant, expires_at: token.expires_at,
        scopes: ['MERCHANT_PROFILE_READ', 'ITEMS_READ'] });
    }
    if (url.pathname === '/oauth2/revoke') {
      return revokeStatus === 200 ? Response.json({ success: true })
        : Response.json({ errors: [{ code: 'NOT_FOUND' }] }, { status: revokeStatus });
    }
    if (url.pathname === '/v2/merchants/me') return Response.json({ merchant: { id: token.merchant_id, country: 'US', business_name: 'Test Store' } });
    if (url.pathname === '/v2/locations') return Response.json({ locations: [{ id: 'L1', name: 'Harlem' }] });
    throw new Error('Unexpected API call');
  };
  const service = createSquareMerchantService({ config, store, request, clock: () => now,
    canManageMerchant: async (a) => permitted && a.userId === actor.userId && a.organizationId === actor.organizationId,
    onRefreshFailure: (id) => { failures.push(id); } });
  async function begin() {
    const result = await service.begin(actor, ['ITEMS_READ']);
    const state = new URL(result.authorizationURL).searchParams.get('state');
    assert.ok(state); return state;
  }
  async function connect() {
    const state = await begin();
    const grant = await service.consumeCallback(actor, state);
    await service.complete(grant, 'code-test');
    return state;
  }
  return { store, service, begin, connect, failures, refreshCount: () => refreshCount,
    advance: (ms: number) => { now = new Date(now.getTime() + ms); },
    setPermission: (value: boolean) => { permitted = value; },
    setRefreshFails: (value: boolean) => { refreshFails = value; },
    setMerchant: (id: string) => { inspectedMerchant = id; },
    setOmitRefreshToken: (value: boolean) => { omitRefreshToken = value; },
    setRevokeStatus: (value: number) => { revokeStatus = value; } };
}

test('callback grant is bound to the initiating user and session, expires and is one-use', async () => {
  const f = fixture();
  const state = await f.begin();
  await assert.rejects(f.service.consumeCallback({ ...actor, userId: 'other-user' }, state), /Invalid or expired/);
  await assert.rejects(f.service.consumeCallback({ ...actor, sessionId: 'other-session' }, state), /Invalid or expired/);
  await f.service.consumeCallback(actor, state);
  await assert.rejects(f.service.consumeCallback(actor, state), /Invalid or expired/);
  const expiring = await f.begin();
  f.advance(10 * 60 * 1000);
  await assert.rejects(f.service.consumeCallback(actor, expiring), /Invalid or expired/);
});
test('tenant permissions are checked before initiation, callback and subsequent reads', async () => {
  const f = fixture();
  await assert.rejects(f.service.begin({ ...actor, organizationId: 'org-b' }), /permission required/);
  const state = await f.begin();
  f.setPermission(false);
  await assert.rejects(f.service.consumeCallback(actor, state), /permission required/);
  f.setPermission(true);
  await f.connect();
  f.setPermission(false);
  await assert.rejects(f.service.status(actor), /permission required/);
  await assert.rejects(f.service.disconnect(actor), /permission required/);
});
test('mismatched merchant identity is not persisted', async () => {
  const f = fixture();
  f.setMerchant('wrong-merchant');
  await assert.rejects(f.connect(), /identity mismatch/);
  assert.equal(await f.store.get(actor.organizationId), null);
});
test('connection metadata never contains tokens; scopes gate server access', async () => {
  const f = fixture();
  await f.connect();
  const status = await f.service.status(actor);
  assert.equal(status.status, 'valid');
  assert.doesNotMatch(JSON.stringify(status), /token-a|refresh-a/);
  assert.equal((await f.service.merchant(actor)).business_name, 'Test Store');
  assert.deepEqual(await f.service.locations(actor), [{ id: 'L1', name: 'Harlem' }]);
  await assert.rejects(f.service.getAccessToken(actor.organizationId, ['PAYMENTS_WRITE']), /permission unavailable/);
  assert.equal(await f.service.getAccessToken(actor.organizationId, ['ITEMS_READ']), token.access_token);
});
test('scheduler renews idle sellers, reports failures and retries on a subsequent run', async () => {
  const f = fixture();
  await f.connect();
  assert.deepEqual(await f.service.refreshDueConnections(), { examined: 0, failed: 0 });
  f.advance(REFRESH_INTERVAL_MS);
  f.setRefreshFails(true);
  assert.deepEqual(await f.service.refreshDueConnections(), { examined: 1, failed: 1 });
  assert.deepEqual(f.failures, [actor.organizationId]);
  f.setRefreshFails(false);
  assert.deepEqual(await f.service.refreshDueConnections(), { examined: 1, failed: 0 });
  assert.equal(f.refreshCount(), 2);
  assert.deepEqual(await f.service.refreshDueConnections(), { examined: 0, failed: 0 });
});
test('disconnect revokes and erases credentials', async () => {
  const f = fixture();
  await f.connect();
  await f.service.disconnect(actor);
  assert.equal((await f.service.status(actor)).status, 'disconnected');
  assert.equal((await f.store.get(actor.organizationId))?.token, null);
  await assert.rejects(f.service.getAccessToken(actor.organizationId, []), /unavailable/);
});
test('AES-256-GCM binds ciphertext to merchant/tenant and supports old keys during rotation', () => {
  const oldKey = new Uint8Array(32).fill(1);
  const newKey = new Uint8Array(32).fill(2);
  const binding = ['app', 'org-a', 'merchant-a'];
  const first = createSquareTokenCipher({ activeKeyId: 'v1', keys: { v1: oldKey } });
  const encrypted = first.seal('refresh-test', binding);
  assert.doesNotMatch(encrypted, /refresh-test/);
  assert.notEqual(first.seal('refresh-test', binding), encrypted);
  const rotated = createSquareTokenCipher({ activeKeyId: 'v2', keys: { v1: oldKey, v2: newKey } });
  assert.equal(rotated.open(encrypted, binding), 'refresh-test');
  assert.equal(JSON.parse(rotated.seal('refresh-test', binding)).kid, 'v2');
  assert.throws(() => rotated.open(encrypted, ['app', 'org-b', 'merchant-a']), /decrypt/);
  const tampered = JSON.parse(encrypted);
  tampered.tag = Buffer.alloc(16).toString('base64url');
  assert.throws(() => rotated.open(JSON.stringify(tampered), binding), /decrypt/);
});
test('signed revocation uses the raw body, rejects forged events and tolerates duplicate delivery', async () => {
  const f = fixture();
  await f.connect();
  const notificationURL = 'https://merchant.example.test/webhooks/square';
  const signatureKey = 'webhook-test-key';
  const handler = createSquareWebhookHandler({ store: f.store, notificationURL, signatureKey });
  const raw = JSON.stringify({ type: 'oauth.authorization.revoked', merchant_id: token.merchant_id,
    event_id: 'event-1', created_at: '2026-12-01T01:00:00Z', data: { object: { revocation: { revoked_at: '2026-12-01T00:30:00Z' } } } });
  const sign = (body: string) => createHmac('sha256', signatureKey).update(notificationURL).update(body).digest('base64');
  const req = (body: string, signature: string) => new Request(notificationURL, { method: 'POST', body,
    headers: { 'x-square-hmacsha256-signature': signature } });
  assert.equal((await handler(req(raw + ' ', sign(raw)))).status, 401);
  assert.equal((await f.service.status(actor)).status, 'valid');
  assert.equal((await handler(req(raw, sign(raw)))).status, 204);
  assert.equal((await handler(req(raw, sign(raw)))).status, 204);
  assert.equal((await f.service.status(actor)).status, 'revoked');
  assert.equal((await f.store.get(actor.organizationId))?.token, null);
});

test('a refresh response without refresh_token keeps the stored refresh token', async () => {
  const f = fixture();
  await f.connect();
  f.setOmitRefreshToken(true);
  await f.service.refresh(actor);
  const stored = await f.store.get(actor.organizationId);
  assert.equal(stored?.token?.access_token, 'token-b');
  assert.equal(stored?.token?.refresh_token, token.refresh_token);
});
test('getAccessToken refreshes only when due', async () => {
  const f = fixture();
  await f.connect();
  assert.equal(await f.service.getAccessToken(actor.organizationId, []), token.access_token);
  assert.equal(f.refreshCount(), 0);
  f.advance(REFRESH_INTERVAL_MS);
  await f.service.getAccessToken(actor.organizationId, []);
  assert.equal(f.refreshCount(), 1);
});
test('failed revoke preserves credentials and can be retried after fixing client authorization', async () => {
  for (const status of [401, 403, 404, 500]) {
    const f = fixture();
    await f.connect();
    f.setRevokeStatus(status);
    await assert.rejects(f.service.disconnect(actor));
    assert.equal((await f.store.get(actor.organizationId))?.state, 'active');
    assert.equal((await f.store.get(actor.organizationId))?.token?.refresh_token, token.refresh_token);
    f.setRevokeStatus(200);
    assert.deepEqual(await f.service.disconnect(actor), { connected: false });
    assert.equal((await f.store.get(actor.organizationId))?.token, null);
  }
});

test('delayed signed revocation cannot invalidate consent newer than revoked_at', async () => {
  const f = fixture();
  await f.connect();
  const notificationURL = 'https://merchant.example.test/webhooks/square';
  const signatureKey = 'webhook-test-key';
  const handler = createSquareWebhookHandler({ store: f.store, notificationURL, signatureKey });
  const raw = JSON.stringify({ type: 'oauth.authorization.revoked', merchant_id: token.merchant_id,
    event_id: 'delayed', created_at: '2026-12-01T00:01:00Z', data: { object: { revocation: { revoked_at: '2026-11-30T23:59:00Z' } } } });
  const sign = (value: string) => createHmac('sha256', signatureKey).update(notificationURL).update(value).digest('base64');
  const req = (value: string) => new Request(notificationURL, { method: 'POST', body: value, headers: { 'x-square-hmacsha256-signature': sign(value) } });
  assert.equal((await handler(req(JSON.stringify({ type: 'oauth.authorization.revoked', merchant_id: token.merchant_id, event_id: 'missing', created_at: '2026-12-01T00:01:00Z' })))).status, 400);
  assert.equal((await handler(req(raw))).status, 204);
  assert.equal((await f.store.get(actor.organizationId))?.state, 'active');
});

test('consent completed after an earlier revocation can establish a fresh grant', async () => {
  const f = fixture();
  await f.connect();
  f.advance(1000);
  const state = await f.begin();
  f.advance(1000);
  await f.store.recordRevocation({ eventId: 'old', merchantId: token.merchant_id, createdAt: new Date('2026-12-01T00:00:02Z') });
  f.advance(1000);
  await f.service.complete(await f.service.consumeCallback(actor, state), 'fresh-code');
  assert.equal((await f.store.get(actor.organizationId))?.authorizedAt.toISOString(), '2026-12-01T00:00:03.000Z');
  await f.store.recordRevocation({ eventId: 'old-delayed', merchantId: token.merchant_id, createdAt: new Date('2026-12-01T00:00:02Z') });
  assert.equal((await f.store.get(actor.organizationId))?.state, 'active');
  await f.store.recordRevocation({ eventId: 'new-revoke', merchantId: token.merchant_id, createdAt: new Date('2026-12-01T00:00:04Z') });
  assert.equal((await f.store.get(actor.organizationId))?.state, 'revoked');
});

test('disconnect reports no active grant or granted scopes', async () => {
  const f = fixture();
  await f.connect();
  await f.service.disconnect(actor);
  const status = await f.service.status(actor);
  assert.equal(status.grantActive, false);
  assert.deepEqual(status.scopes, []);
});

test('scope upgrade keeps granted scopes; a reduced scope set needs a confirmed disconnect first', async () => {
  const f = fixture();
  await f.connect();
  const scopesOf = (url: string) => new URL(url).searchParams.get('scope')?.split(' ');
  const upgrade = await f.service.begin(actor, ['ORDERS_READ']);
  assert.deepEqual(scopesOf(upgrade.authorizationURL), ['ITEMS_READ', 'MERCHANT_PROFILE_READ', 'ORDERS_READ']);
  const unchanged = await f.service.begin(actor, []);
  assert.deepEqual(scopesOf(unchanged.authorizationURL), ['ITEMS_READ', 'MERCHANT_PROFILE_READ']);
  await f.service.disconnect(actor);
  const reduced = await f.service.begin(actor, []);
  assert.deepEqual(scopesOf(reduced.authorizationURL), ['MERCHANT_PROFILE_READ']);
  await assert.rejects(f.service.begin(actor, ['PAYMENTS_WRITE']), /not enabled/);
});

test('status reports renewal as current, due at six days and overdue at eight', async () => {
  const f = fixture();
  await f.connect();
  assert.equal((await f.service.status(actor)).renewal, 'current');
  f.advance(REFRESH_INTERVAL_MS);
  assert.equal((await f.service.status(actor)).renewal, 'due');
  f.advance(2 * 24 * 60 * 60 * 1000);
  assert.equal((await f.service.status(actor)).renewal, 'overdue');
  await f.service.disconnect(actor);
  assert.equal((await f.service.status(actor)).renewal, undefined);
});

test('operational health counts connections without organization or merchant identifiers', async () => {
  const f = fixture();
  await f.connect();
  const healthy = await f.service.health();
  assert.deepEqual(healthy, { status: 'ok', active: 1, disconnected: 0, revoked: 0, refreshDue: 0, renewalOverdue: 0,
    expired: 0, pendingGrants: 0, lastRevocationReceivedAt: null });
  assert.doesNotMatch(JSON.stringify(healthy), /org-a|merchant-a|token-a|refresh-a/);
  f.advance(8 * 24 * 60 * 60 * 1000);
  const stale = await f.service.health();
  assert.equal(stale.status, 'attention');
  assert.equal(stale.refreshDue, 1);
  assert.equal(stale.renewalOverdue, 1);
  await f.service.disconnect(actor);
  const after = await f.service.health();
  assert.equal(after.status, 'ok');
  assert.equal(after.active, 0);
  assert.equal(after.disconnected, 1);
});

test('organization health reports scopes, renewal and discovery without credentials, for permitted actors only', async () => {
  const f = fixture();
  const diagnostics = { webhookConfigured: true, configurationValid: true };
  const empty = await f.service.organizationHealth(actor, diagnostics);
  assert.equal(empty.connection.status, 'not_connected');
  assert.equal(empty.merchant, null);
  assert.deepEqual(empty.renewal, { lastRenewedAt: null, nextDueAt: null, status: null, lastFailureAt: null });
  await f.connect();
  const health = await f.service.organizationHealth(actor, diagnostics);
  assert.equal(health.connection.status, 'valid');
  assert.deepEqual(health.merchant, { id: token.merchant_id, businessName: 'Test Store' });
  assert.deepEqual(health.locations, [{ id: 'L1', name: 'Harlem', status: null }]);
  assert.deepEqual(health.scopes.granted, ['ITEMS_READ', 'MERCHANT_PROFILE_READ']);
  assert.deepEqual(health.scopes.notGranted, ['INVENTORY_READ', 'ORDERS_READ']);
  assert.equal(health.renewal.status, 'current');
  assert.equal(health.renewal.lastRenewedAt, '2026-12-01T00:00:00.000Z');
  assert.equal(health.renewal.nextDueAt, '2026-12-07T00:00:00.000Z');
  assert.equal(health.webhook.configured, true);
  assert.equal(health.configurationValid, true);
  assert.equal('configuration' in health, false);
  assert.equal(health.detailsUnavailable, false);
  assert.doesNotMatch(JSON.stringify(health), /token-a|refresh-a|test-secret/);
  await assert.rejects(f.service.organizationHealth({ ...actor, organizationId: 'org-b' }, diagnostics), /permission required/);
});
