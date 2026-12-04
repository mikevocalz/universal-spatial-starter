#!/usr/bin/env node
// Square Sandbox acceptance run for merchant authorization (issue #110).
//
// Drives a running local Payload (default http://localhost:3000) through the
// real Square Sandbox: consent URL, callback, token introspection, merchant and
// location discovery, manual and scheduled renewal, scope upgrade, disconnect,
// reduced-scope reconnection, external revocation through the signed webhook,
// webhook replay, cross-organization denial and health reporting.
//
// Output is one JSON object per line on stdout. It never contains an access
// token, refresh token, authorization code, application secret, webhook
// signature key, scheduler secret or database URL. The consent URL is printed
// once per consent round (it carries the public application ID and a one-use
// state value) so a person or browser agent can approve it.
//
// Reads Sandbox credentials from the macOS Keychain, service `square-sandbox`,
// accounts application-id, application-secret, webhook-signature-key and
// location-id. Reads from the environment (the same values the local Payload
// server runs with):
//   SQUARE_REFRESH_SECRET               scheduler and operator-health bearer
//   SQUARE_WEBHOOK_NOTIFICATION_URL     exact URL registered on the subscription
//   SQUARE_HOST_MIGRATION_DATABASE_URL  operator connection: provisions the test
//                                       organization and backdates one renewal
//   SQUARE_ACCEPTANCE_URL               optional, default http://localhost:3000
//   SQUARE_ACCEPTANCE_EMAIL / _PASSWORD optional existing user; otherwise the
//                                       run signs up a new user
//   SQUARE_ACCEPTANCE_SCOPES            optional scopes for the first consent: `all` for
//                                       every scope in SQUARE_ALLOWED_SCOPES, or a
//                                       comma-separated list (default: profile only)
//   SQUARE_ACCEPTANCE_CONNECT_ONLY=1    stop after consent, introspection and discovery,
//                                       leaving the Sandbox seller connected
//   SQUARE_ACCEPTANCE_ALLOW_REMOTE=1    required to target a non-loopback origin or
//                                       database (the run sends the scheduler secret,
//                                       a signed webhook and owner-level SQL there)
//   SQUARE_ACCEPTANCE_WEBHOOK_WAIT_MS   optional, default 120000
//
// Consent handoff: Square redirects the browser to
// <origin>/payload-api/auth/square/callback?code=...&state=... . That browser
// has no session for the run's user, so the server refuses it before the
// one-use state is consumed. Write the full URL from the address bar into the
// callback file the run names; the run replays the callback with its own
// session, then deletes the file. In Sandbox, open the test seller's dashboard
// in the same browser before approving.
//
// Run from the repository root:
//   node packages/payload/scripts/square-sandbox-lifecycle.mjs
import { execFileSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';

const origin = new URL(process.env.SQUARE_ACCEPTANCE_URL ?? 'http://localhost:3000').origin;
const auth = origin + '/payload-api/auth';
const square = auth + '/square';
const runId = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14) + '-' + randomBytes(3).toString('hex');
const organizationId = 'square-acceptance';
const otherOrganizationId = 'square-acceptance-other';
// A private directory (mode 0700) holds the callback URL, which carries the code.
const callbackDir = mkdtempSync(join(tmpdir(), 'square-acceptance-'));
const callbackFile = join(callbackDir, 'callback-url.txt');
const connectOnly = process.env.SQUARE_ACCEPTANCE_CONNECT_ONLY === '1';
const webhookWaitMs = Number(process.env.SQUARE_ACCEPTANCE_WEBHOOK_WAIT_MS ?? 120_000);
const results = [];

function emit(record) {
  process.stdout.write(JSON.stringify({ run: runId, at: new Date().toISOString(), ...record }) + '\n');
}
function keychain(account) {
  try {
    return execFileSync('security', ['find-generic-password', '-s', 'square-sandbox', '-a', account, '-w'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || undefined;
  } catch { return undefined; }
}
class StepFailure extends Error {}
function check(condition, message) { if (!condition) throw new StepFailure(message); }
async function step(name, run, { required = true } = {}) {
  try {
    const detail = await run();
    if (detail && detail.skipped) {
      results.push({ step: name, result: 'skipped' });
      emit({ step: name, result: 'skipped', ...detail });
      return undefined;
    }
    results.push({ step: name, result: 'pass' });
    emit({ step: name, result: 'pass', ...(detail ?? {}) });
    return detail;
  } catch (error) {
    // Only our own assertion text is printed; provider and driver errors may
    // carry request data, so they are reduced to their class name.
    const reason = error instanceof StepFailure ? error.message : 'unexpected ' + (error?.name ?? 'error');
    results.push({ step: name, result: 'fail' });
    emit({ step: name, result: 'fail', reason });
    if (required) throw new StepFailure('stop');
    return undefined;
  }
}

// Cookie jar for the run's Better Auth session.
const jar = new Map();
async function call(url, { method = 'GET', body, headers = {}, redirect = 'manual', cookies = true } = {}) {
  const init = { method, redirect, headers: { origin, ...headers } };
  if (cookies && jar.size) init.headers.cookie = [...jar].map(([k, v]) => k + '=' + v).join('; ');
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  let response;
  try { response = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) }); }
  catch (error) {
    throw new StepFailure('could not reach ' + new URL(url).origin + new URL(url).pathname + ' (' + (error?.cause?.code ?? error?.name ?? 'network error') + ')');
  }
  if (cookies) {
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(';')[0];
      const equal = pair.indexOf('=');
      if (equal > 0) jar.set(pair.slice(0, equal), pair.slice(equal + 1));
    }
  }
  return response;
}
async function json(url, options) {
  const response = await call(url, options);
  const text = await response.text();
  let data;
  try { data = text ? JSON.parse(text) : undefined; } catch { data = undefined; }
  return { status: response.status, data, location: response.headers.get('location') };
}
const query = (path, organization = organizationId) => square + path + '?' + new URLSearchParams({ organizationId: organization });
const status = async () => {
  const result = await json(query('/status'));
  check(result.status === 200, 'status returned HTTP ' + result.status);
  return result.data;
};
const sortStrings = (values) => [...values].sort();

async function waitForCallback(round) {
  await rm(callbackFile, { force: true });
  emit({ step: 'consent-' + round, action: 'approve in the Sandbox seller browser, then write the full callback URL from the address bar into callbackFile',
    callbackFile, timeoutSeconds: 300 });
  const deadline = Date.now() + 300_000;
  while (Date.now() < deadline) {
    let text;
    try { text = (await readFile(callbackFile, 'utf8')).trim(); } catch { text = ''; }
    if (text) {
      await rm(callbackFile, { force: true });
      const url = new URL(text);
      check(url.origin === origin && url.pathname === '/payload-api/auth/square/callback',
        'callback file must hold the ' + origin + '/payload-api/auth/square/callback URL');
      return url.search;
    }
    await delay(1000);
  }
  throw new StepFailure('no callback URL within five minutes');
}
async function consent(round, scopes) {
  const started = await json(square + '/connect', { method: 'POST', body: { organizationId, scopes } });
  check(started.status === 200 && started.data?.authorizationURL, 'connect returned HTTP ' + started.status);
  const authorize = new URL(started.data.authorizationURL);
  check(authorize.origin === 'https://connect.squareupsandbox.com' && authorize.pathname === '/oauth2/authorize',
    'authorization URL is not the Square Sandbox authorize endpoint');
  check(authorize.searchParams.get('redirect_uri') === square + '/callback', 'redirect_uri does not match ' + square + '/callback');
  check(authorize.searchParams.get('session') === 'true', 'Sandbox consent must send session=true');
  const requested = sortStrings(authorize.searchParams.get('scope').split(' '));
  emit({ step: 'consent-' + round, action: 'open', authorizationURL: authorize.href, requestedScopes: requested });
  const search = await waitForCallback(round);
  const completed = await call(square + '/callback' + search);
  const outcome = new URL(completed.headers.get('location') ?? origin + '/?square=missing').searchParams.get('square');
  check(outcome === 'connected', 'callback outcome was ' + outcome);
  const replay = await call(square + '/callback' + search);
  const replayOutcome = new URL(replay.headers.get('location') ?? origin + '/?square=missing').searchParams.get('square');
  check(replayOutcome === 'failed', 'replayed callback outcome was ' + replayOutcome + ', expected failed');
  return { requested };
}

const keys = {
  applicationId: keychain('application-id'),
  applicationSecret: keychain('application-secret'),
  webhookSignatureKey: keychain('webhook-signature-key'),
  locationId: keychain('location-id'),
};
const ownerURL = process.env.SQUARE_HOST_MIGRATION_DATABASE_URL;
const refreshSecret = process.env.SQUARE_REFRESH_SECRET;
const notificationURL = process.env.SQUARE_WEBHOOK_NOTIFICATION_URL;
const owner = ownerURL ? new pg.Pool({ connectionString: ownerURL, max: 2 }) : undefined;
const namespace = JSON.stringify(['sandbox', keys.applicationId ?? '']);
let exitCode = 0;

try {
  await step('preflight', async () => {
    const present = Object.fromEntries(Object.entries(keys).map(([name, value]) => [name, value !== undefined]));
    const environment = { SQUARE_REFRESH_SECRET: !!refreshSecret, SQUARE_WEBHOOK_NOTIFICATION_URL: !!notificationURL,
      SQUARE_HOST_MIGRATION_DATABASE_URL: !!ownerURL };
    check(Object.values(present).every(Boolean), 'missing Keychain entries: ' + JSON.stringify(present));
    check(Object.values(environment).every(Boolean), 'missing environment: ' + JSON.stringify(environment));
    const loopback = (host) => ['localhost', '127.0.0.1', '[::1]'].includes(host);
    check(process.env.SQUARE_ACCEPTANCE_ALLOW_REMOTE === '1' || (loopback(new URL(origin).hostname) && loopback(new URL(ownerURL).hostname)),
      'target and database must be loopback; set SQUARE_ACCEPTANCE_ALLOW_REMOTE=1 to override');
    const ok = await json(auth + '/ok', { cookies: false });
    check(ok.status === 200, 'Payload at ' + origin + ' answered ' + ok.status + ' on /payload-api/auth/ok');
    return { origin, keychain: present, environment };
  });

  const user = await step('session', async () => {
    let email = process.env.SQUARE_ACCEPTANCE_EMAIL;
    let password = process.env.SQUARE_ACCEPTANCE_PASSWORD;
    let created = false;
    if (!email || !password) {
      email = 'square-acceptance-' + runId + '@example.test';
      password = randomBytes(24).toString('base64url');
      const signUp = await json(auth + '/sign-up/email', { method: 'POST', body: { email, password, name: 'Square acceptance' } });
      check(signUp.status === 200, 'sign-up returned HTTP ' + signUp.status + '; set SQUARE_ACCEPTANCE_EMAIL and _PASSWORD');
      created = true;
    }
    if (!jar.size) {
      const signIn = await json(auth + '/sign-in/email', { method: 'POST', body: { email, password } });
      check(signIn.status === 200, 'sign-in returned HTTP ' + signIn.status);
    }
    const session = await json(auth + '/get-session');
    const id = session.data?.user?.id;
    check(session.status === 200 && id !== undefined, 'no session after sign-in');
    return { userId: String(id), createdUser: created };
  });

  await step('provision-organization', async () => {
    await owner.query("INSERT INTO square_private.square_host_organization (id,name) VALUES ($1,'Square acceptance'),($2,'Square acceptance (other)') ON CONFLICT (id) DO NOTHING",
      [organizationId, otherOrganizationId]);
    await owner.query("INSERT INTO square_private.square_host_membership (organization_id,user_id,role) VALUES ($1,$2,'owner') ON CONFLICT (organization_id,user_id) DO UPDATE SET role='owner'",
      [organizationId, Number(user.userId)]);
    await owner.query('DELETE FROM square_private.square_host_membership WHERE organization_id=$1 AND user_id=$2', [otherOrganizationId, Number(user.userId)]);
    const listed = await json(square + '/organizations');
    check(listed.status === 200, 'organizations returned HTTP ' + listed.status);
    const ids = listed.data.organizations.map((o) => o.id);
    check(ids.includes(organizationId) && !ids.includes(otherOrganizationId), 'organization list is not limited to memberships');
    return { organizationId, allowedScopes: listed.data.allowedScopes };
  });

  await step('cross-organization-denied', async () => {
    const connect = await json(square + '/connect', { method: 'POST', body: { organizationId: otherOrganizationId } });
    const health = await json(query('/health', otherOrganizationId));
    const read = await json(query('/status', otherOrganizationId));
    check(connect.status === 403 && health.status === 403 && read.status === 403,
      'expected 403 for another organization, got connect ' + connect.status + ', health ' + health.status + ', status ' + read.status);
    return { connect: connect.status, health: health.status, status: read.status };
  });

  await step('reset-previous-run', async () => {
    const current = await status();
    if (connectOnly) return { previousStatus: current.status, disconnected: false };
    if (!current.grantActive) return { previousStatus: current.status, disconnected: false };
    const result = await json(square + '/disconnect', { method: 'POST', body: { organizationId } });
    check(result.status === 200, 'disconnect returned HTTP ' + result.status);
    return { previousStatus: current.status, disconnected: true };
  });

  const first = await step('consent-and-callback', async () => {
    const wanted = process.env.SQUARE_ACCEPTANCE_SCOPES?.trim();
    const allowed = wanted ? (await json(square + '/organizations')).data.allowedScopes : [];
    const scopes = !wanted ? [] : wanted === 'all' ? allowed : wanted.split(',').map((scope) => scope.trim()).filter(Boolean);
    const round = await consent(1, scopes);
    check(scopes.every((scope) => round.requested.includes(scope)), 'consent did not request ' + scopes.join(' '));
    return round;
  });
  let connected;
  await step('introspection-and-discovery', async () => {
    connected = await status();
    check(connected.status === 'valid' && connected.grantActive === true, 'status is ' + connected.status);
    check(connected.scopes.includes('MERCHANT_PROFILE_READ'), 'MERCHANT_PROFILE_READ missing from introspected scopes');
    check(connected.renewal === 'current', 'renewal is ' + connected.renewal);
    const missing = first.requested.filter((scope) => !connected.scopes.includes(scope));
    check(missing.length === 0, 'introspected token lacks requested scopes: ' + missing.join(' '));
    const merchant = await json(query('/merchant'));
    check(merchant.status === 200 && merchant.data.id === connected.merchantId, 'merchant profile does not match the introspected merchant');
    const locations = await json(query('/locations'));
    check(locations.status === 200 && Array.isArray(locations.data), 'locations returned HTTP ' + locations.status);
    const ids = locations.data.map((location) => location.id);
    check(ids.includes(keys.locationId), 'Keychain location-id is not among the discovered locations');
    return { requestedScopes: first.requested, grantedScopes: sortStrings(connected.scopes), merchantId: connected.merchantId,
      merchantCountry: merchant.data.country, locationCount: ids.length, keychainLocationFound: true, expiresAt: connected.expiresAt };
  });

  if (connectOnly) {
    await step('connect-only', async () => ({ organizationId, merchantId: connected.merchantId, bindingActive: connected.grantActive === true,
      note: 'stopped before refresh, disconnect and revocation; the seller stays connected' }));
  } else {
  await step('manual-refresh', async () => {
    const before = await status();
    await delay(1100);
    const refreshed = await json(square + '/refresh', { method: 'POST', body: { organizationId } });
    check(refreshed.status === 200 && refreshed.data.status === 'valid', 'refresh returned HTTP ' + refreshed.status);
    check(new Date(refreshed.data.refreshedAt) > new Date(before.refreshedAt), 'refreshedAt did not advance');
    check(sortStrings(refreshed.data.scopes).join() === sortStrings(before.scopes).join(), 'scopes changed across refresh');
    return { refreshedAt: refreshed.data.refreshedAt, expiresAt: refreshed.data.expiresAt,
      note: 'code-flow refresh returns the same refresh token; only PKCE rotates it (Square ObtainToken reference)' };
  });

  await step('scheduled-renewal', async () => {
    const backdated = await owner.query(
      "UPDATE square_private.square_merchant_connection SET refreshed_at = now() - interval '7 days' WHERE namespace=$1 AND organization_id=$2 AND state='active' RETURNING organization_id",
      [namespace, organizationId]);
    check(backdated.rowCount === 1, 'no active connection row to backdate');
    check((await status()).renewal === 'due', 'renewal did not report due after backdating');
    const run = await json(origin + '/payload-api/square/refresh-due', { method: 'POST', body: {}, cookies: false,
      headers: { authorization: 'Bearer ' + refreshSecret } });
    check(run.status === 200 && run.data.failed === 0 && run.data.examined >= 1, 'refresh-due returned HTTP ' + run.status + ' ' + JSON.stringify(run.data));
    const after = await status();
    check(after.renewal === 'current' && Date.now() - new Date(after.refreshedAt).getTime() < 120_000, 'scheduled renewal did not refresh the connection');
    const health = await json(origin + '/payload-api/square/health', { cookies: false, headers: { authorization: 'Bearer ' + refreshSecret } });
    check(health.status === 200 && health.data.status === 'ok', 'operator health returned HTTP ' + health.status);
    const optional = ['SQUARE_REFRESH_URL', 'SQUARE_SERVICE_SECRET'];
    const invalid = health.data.configuration.filter((c) => !c.valid && (c.present || !optional.includes(c.name))).map((c) => c.name);
    check(invalid.length === 0, 'invalid settings: ' + invalid.join(', '));
    const { configuration, ...counts } = health.data;
    return { scheduler: run.data, refreshedAt: after.refreshedAt, operatorHealth: counts, settingsChecked: configuration.length };
  });

  await step('scope-upgrade', async () => {
    const allowed = (await json(square + '/organizations')).data.allowedScopes;
    const extra = process.env.SQUARE_ACCEPTANCE_EXTRA_SCOPE ?? allowed.find((scope) => scope !== 'MERCHANT_PROFILE_READ' && !connected.scopes.includes(scope));
    if (!extra) return { skipped: true, reason: 'SQUARE_ALLOWED_SCOPES allows no scope beyond the current grant' };
    const round = await consent(2, [extra]);
    check(round.requested.includes('MERCHANT_PROFILE_READ') && round.requested.includes(extra), 'upgrade did not request existing plus new scope');
    const upgraded = await status();
    check(upgraded.status === 'valid' && upgraded.scopes.includes(extra) && upgraded.scopes.includes('MERCHANT_PROFILE_READ'),
      'introspected scopes after upgrade: ' + upgraded.scopes.join(' '));
    return { added: extra, requestedScopes: round.requested, grantedScopes: sortStrings(upgraded.scopes) };
  }, { required: false });

  await step('disconnect', async () => {
    const result = await json(square + '/disconnect', { method: 'POST', body: { organizationId } });
    check(result.status === 200 && result.data.connected === false, 'disconnect returned HTTP ' + result.status);
    const after = await status();
    check(after.status === 'disconnected' && after.grantActive === false && after.scopes.length === 0, 'status after disconnect is ' + after.status);
    const locations = await json(query('/locations'));
    check(locations.status === 400, 'locations after disconnect returned HTTP ' + locations.status);
    return { status: after.status };
  });

  await step('reduced-scope-reconnect', async () => {
    const round = await consent(3, []);
    check(round.requested.join() === 'MERCHANT_PROFILE_READ', 'reconnect requested ' + round.requested.join(' '));
    const after = await status();
    check(after.status === 'valid', 'status after reconnect is ' + after.status);
    check(after.merchantId === connected.merchantId, 'reconnected to a different merchant');
    return { requestedScopes: round.requested, grantedScopes: sortStrings(after.scopes),
      reducedToRequested: sortStrings(after.scopes).join() === 'MERCHANT_PROFILE_READ' };
  });

  await step('external-revocation-webhook', async () => {
    // Outside the app: revoke the full grant with the application credentials,
    // as the seller's dashboard would. Only Square's signed webhook can tell
    // the app; the run then waits for that webhook to mark the grant revoked.
    const merchantId = (await status()).merchantId;
    const response = await fetch('https://connect.squareupsandbox.com/oauth2/revoke', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15_000),
      headers: { 'content-type': 'application/json', authorization: 'Client ' + keys.applicationSecret, 'Square-Version': '2026-11-18' },
      body: JSON.stringify({ client_id: keys.applicationId, merchant_id: merchantId, revoke_only_access_token: false }),
    });
    check(response.ok, 'Square revoke returned HTTP ' + response.status);
    const revokedAt = Date.now();
    while (Date.now() - revokedAt < webhookWaitMs) {
      const current = await status();
      if (current.status === 'revoked') {
        const health = await json(query('/health'));
        return { secondsToWebhook: Math.round((Date.now() - revokedAt) / 1000), lastRevocationAt: health.data?.webhook?.lastRevocationAt,
          lastVerifiedDeliveryAt: health.data?.webhook?.lastVerifiedDeliveryAt };
      }
      await delay(2000);
    }
    throw new StepFailure('no verified oauth.authorization.revoked webhook within ' + webhookWaitMs / 1000 + 's; check the tunnel and subscription URL');
  }, { required: false });

  await step('webhook-signature-and-replay', async () => {
    const eventId = 'acceptance-' + runId;
    const raw = JSON.stringify({ merchant_id: 'acceptance-synthetic-' + runId, type: 'oauth.authorization.revoked', event_id: eventId,
      created_at: new Date().toISOString(), data: { type: 'revocation', id: eventId, object: { revocation: { revoked_at: new Date().toISOString(), revoker_type: 'MERCHANT' } } } });
    const signature = createHmac('sha256', keys.webhookSignatureKey).update(notificationURL).update(raw).digest('base64');
    const post = (headers) => call(origin + '/payload-api/square/webhook', { method: 'POST', body: raw, headers, cookies: false });
    const unsigned = (await post({})).status;
    const forged = (await post({ 'x-square-hmacsha256-signature': createHmac('sha256', 'wrong-key').update(notificationURL).update(raw).digest('base64') })).status;
    const firstDelivery = (await post({ 'x-square-hmacsha256-signature': signature })).status;
    const replay = (await post({ 'x-square-hmacsha256-signature': signature })).status;
    const stored = await owner.query('SELECT count(*)::int AS n FROM square_private.square_revocation_event WHERE namespace=$1 AND event_id=$2', [namespace, eventId]);
    check(unsigned === 401 && forged === 401, 'unsigned/forged deliveries returned ' + unsigned + '/' + forged);
    check(firstDelivery === 204 && replay === 204 && stored.rows[0].n === 1, 'replayed delivery was not deduplicated');
    return { unsigned, forged, firstDelivery, replay, storedEvents: stored.rows[0].n, synthetic: true };
  }, { required: false });

  await step('organization-health', async () => {
    const health = await json(query('/health'));
    check(health.status === 200, 'health returned HTTP ' + health.status);
    check(health.data.configurationValid === true, 'organization health reports invalid settings');
    check(!('configuration' in health.data), 'organization health must not list per-setting checks');
    check(health.data.webhook.configured === true, 'webhook not configured');
    return { connection: health.data.connection.status, scopes: health.data.scopes, renewal: health.data.renewal,
      webhook: health.data.webhook, configurationValid: health.data.configurationValid };
  });
  }
} catch (error) {
  if (!(error instanceof StepFailure)) emit({ step: 'run', result: 'fail', reason: 'unexpected ' + (error?.name ?? 'error') });
} finally {
  await rm(callbackDir, { recursive: true, force: true });
  await owner?.end();
  const failed = results.filter((r) => r.result === 'fail').map((r) => r.step);
  const skipped = results.filter((r) => r.result === 'skipped').map((r) => r.step);
  exitCode = failed.length ? 1 : 0;
  emit({ step: 'summary', label: 'Square Sandbox', passed: results.filter((r) => r.result === 'pass').length, failed, skipped });
  process.exitCode = exitCode;
}
