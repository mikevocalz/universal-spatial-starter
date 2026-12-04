// The Square settings model and actions the Payload admin view and the web
// account page share, against a recorded /payload-api/auth/square (mocked fetch).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SquareOrganizationHealth } from '../../auth/square/public-types.ts';
import {
  configProblems, createSquareSettingsApi, hasSquareGrant, initialSquareScopes, initialSquareSettings, isSquareScopeLocked, renewalKind, scopeRows,
  squareAuthorizationDestination, squareSettingsActions, type SquareSettingsState,
} from './settings.ts';

test('merchant consent only opens the exact Square Sandbox authorization endpoint', () => {
  const good = 'https://connect.squareupsandbox.com/oauth2/authorize?state=fixture';
  assert.equal(squareAuthorizationDestination(good), good);
  for (const bad of ['https://connect.squareup.com/oauth2/authorize', 'https://connect.squareupsandbox.com.evil.test/oauth2/authorize', 'https://evil.test@connect.squareupsandbox.com/oauth2/authorize', 'https://connect.squareupsandbox.com/oauth2/token', 'javascript:alert(1)', good + '#fragment']) {
    assert.throws(() => squareAuthorizationDestination(bad));
  }
});

test('confirmed disconnect or full revocation releases historical optional scopes for fresh consent', () => {
  const scopes = ['MERCHANT_PROFILE_READ', 'ITEMS_READ'];
  for (const status of ['disconnected', 'revoked'] as const) {
    const value = { status, grantActive: false, scopes };
    assert.equal(hasSquareGrant(value), false);
    assert.deepEqual(initialSquareScopes(value), ['MERCHANT_PROFILE_READ']);
    assert.equal(isSquareScopeLocked(value, 'ITEMS_READ'), false);
    assert.equal(isSquareScopeLocked(value, 'MERCHANT_PROFILE_READ'), true);
  }
  // An access-token-only failure does not prove the full grant is gone.
  for (const status of ['valid', 'revoked', 'reauthorization_required'] as const) {
    const value = { status, grantActive: true, scopes };
    assert.equal(hasSquareGrant(value), true);
    assert.deepEqual(initialSquareScopes(value), scopes);
    assert.equal(isSquareScopeLocked(value, 'ITEMS_READ'), true);
  }
});

function health(overrides: Partial<SquareOrganizationHealth> = {}): SquareOrganizationHealth {
  return {
    organizationId: 'org_a', checkedAt: '2026-12-03T12:00:00Z',
    connection: { status: 'valid', grantActive: true, scopes: ['MERCHANT_PROFILE_READ', 'ITEMS_READ'], expiresAt: '2026-12-30T00:00:00Z', refreshedAt: '2026-12-01T00:00:00Z' },
    merchant: { id: 'M1', businessName: 'ATELIER' },
    scopes: { granted: ['MERCHANT_PROFILE_READ', 'ITEMS_READ'], allowed: ['MERCHANT_PROFILE_READ', 'ITEMS_READ', 'PAYMENTS_WRITE'], notGranted: ['PAYMENTS_WRITE'] },
    locations: [{ id: 'L1', name: 'Showroom', status: 'ACTIVE' }], detailsUnavailable: false,
    renewal: { lastRenewedAt: '2026-12-01T00:00:00Z', nextDueAt: '2026-12-29T00:00:00Z', status: 'current', lastFailureAt: null },
    webhook: { configured: true, lastVerifiedDeliveryAt: null, lastRevocationAt: null },
    configuration: [{ name: 'SQUARE_APPLICATION_ID', present: true, valid: true }, { name: 'SQUARE_WEBHOOK_SIGNATURE_KEY', present: false, valid: false }],
    ...overrides,
  };
}

test('renewal reads the server status and treats a failure after the last success as failed', () => {
  assert.equal(renewalKind(health()), 'current');
  assert.equal(renewalKind(health({ renewal: { lastRenewedAt: '2026-12-01T00:00:00Z', nextDueAt: null, status: 'overdue', lastFailureAt: null } })), 'overdue');
  assert.equal(renewalKind(health({ renewal: { lastRenewedAt: '2026-12-01T00:00:00Z', nextDueAt: null, status: 'current', lastFailureAt: '2026-12-02T00:00:00Z' } })), 'failed');
  assert.equal(renewalKind(health({ renewal: { lastRenewedAt: '2026-12-02T00:00:00Z', nextDueAt: null, status: 'current', lastFailureAt: '2026-12-01T00:00:00Z' } })), 'current');
  assert.equal(renewalKind(health({ connection: { status: 'reauthorization_required', grantActive: true, scopes: [] } })), 'reconnect');
  assert.equal(renewalKind(health({ connection: { status: 'not_connected', scopes: [] } })), 'not_connected');
  assert.equal(renewalKind(undefined), 'not_connected');
});

test('permission rows list the required scope first and mark what Square granted', () => {
  assert.deepEqual(scopeRows(['ITEMS_READ'], health()), [
    { scope: 'MERCHANT_PROFILE_READ', granted: true, required: true },
    { scope: 'ITEMS_READ', granted: true, required: false },
    { scope: 'PAYMENTS_WRITE', granted: false, required: false },
  ]);
});

test('configuration problems list only missing or invalid settings', () => {
  assert.deepEqual(configProblems(health().configuration).map((c) => c.name), ['SQUARE_WEBHOOK_SIGNATURE_KEY']);
});

test('actions load the remembered business, keep scopes to the allowed list, and keep the dialog open when disconnect fails', async () => {
  const calls: { path: string; body?: unknown }[] = [];
  let disconnectStatus = 500;
  const run: typeof fetch = async (input, init) => {
    const path = String(input);
    calls.push({ path, ...(typeof init?.body === 'string' ? { body: JSON.parse(init.body) } : {}) });
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (path.endsWith('organizations')) return json({ organizations: [{ id: 'org_a', name: 'A', role: 'owner' }, { id: 'org_b', name: 'B', role: 'admin' }], allowedScopes: ['ITEMS_READ'] });
    if (path.includes('health?')) return json(health({ organizationId: 'org_b', connection: { status: 'not_connected', scopes: [] }, merchant: null, locations: null }));
    if (path.endsWith('disconnect')) return json({ message: 'no' }, disconnectStatus);
    if (path.endsWith('connect')) return json({ authorizationURL: 'https://connect.squareupsandbox.com/oauth2/authorize?state=s' });
    return json({}, 404);
  };
  let state: SquareSettingsState = initialSquareSettings();
  const store = { getState: () => state, setState: (partial: Partial<SquareSettingsState>) => { state = { ...state, ...partial }; } };
  const actions = squareSettingsActions(store, createSquareSettingsApi(run), { read: () => 'org_b', write: () => {} });
  await actions.load();
  assert.equal(store.getState().selected, 'org_b');
  assert.equal(store.getState().snapshot?.value.connection.status, 'not_connected');

  actions.toggleScope('ITEMS_READ', true);
  actions.toggleScope('PAYMENTS_WRITE', true);
  assert.equal(await actions.connect(), 'https://connect.squareupsandbox.com/oauth2/authorize?state=s');
  assert.deepEqual(calls.find((c) => c.path.endsWith('/connect'))?.body, { organizationId: 'org_b', scopes: ['MERCHANT_PROFILE_READ', 'ITEMS_READ'] });

  store.setState({ busy: false });
  actions.setConfirm(true);
  await assert.rejects(actions.disconnect());
  assert.equal(store.getState().confirm, true);
  assert.equal(store.getState().busy, false);
  disconnectStatus = 200;
  await actions.disconnect();
  assert.equal(store.getState().confirm, false);
});
