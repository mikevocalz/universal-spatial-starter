import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exchangeSquareCode, newSquareState, squareAuthorizationURL, squareStateDigest, squareReadScopes,
  refreshSquareToken, revokeSquareMerchant, inspectSquareToken, listSquareLocations, resolveSquareScopes } from './oauth.ts';

const config = { environment: 'sandbox', clientId: 'app-test', clientSecret: 'test-secret',
  redirectUri: 'http://localhost:3000/api/auth/square/callback', allowedScopes: squareReadScopes } as const;
const token = { access_token: 'access-test', refresh_token: 'refresh-test', merchant_id: 'merchant-test', expires_at: '2026-12-31T00:00:00Z' };
test('Square consent uses a fixed sandbox origin, minimal default scope and no secret', () => {
  const state = newSquareState();
  const url = new URL(squareAuthorizationURL(config, state));
  assert.equal(url.origin, 'https://connect.squareupsandbox.com');
  assert.equal(url.searchParams.get('state'), state);
  assert.equal(url.searchParams.get('session'), 'true');
  assert.equal(url.searchParams.get('scope'), 'MERCHANT_PROFILE_READ');
  assert.equal(url.searchParams.get('redirect_uri'), config.redirectUri);
  assert.equal(url.searchParams.has('client_secret'), false);
  assert.notEqual(squareStateDigest(state), state);
  assert.notEqual(newSquareState(), state);
});
test('rejects unauthorized scopes and non-HTTPS production callbacks', () => {
  assert.throws(() => resolveSquareScopes(config, ['PAYMENTS_WRITE']), /permission not enabled/);
  assert.deepEqual(resolveSquareScopes(config, ['ITEMS_READ', 'ITEMS_READ']), ['ITEMS_READ', 'MERCHANT_PROFILE_READ']);
  assert.throws(() => squareAuthorizationURL({ ...config, environment: 'production' }, 'state'), /HTTPS/);
});
test('exchange and refresh use only the fixed Square endpoint', async () => {
  let grantType = '';
  const mock: typeof fetch = async (input, init) => {
    assert.equal(String(input), 'https://connect.squareupsandbox.com/oauth2/token');
    assert.equal(init?.redirect, 'error');
    const body = JSON.parse(String(init?.body));
    grantType = body.grant_type;
    assert.equal(body.redirect_uri, config.redirectUri);
    assert.equal(body.client_secret, config.clientSecret);
    return Response.json(token);
  };
  assert.deepEqual(await exchangeSquareCode(config, 'test-code', mock), token);
  assert.equal(grantType, 'authorization_code');
  assert.deepEqual(await refreshSquareToken(config, token.refresh_token, mock), token);
  assert.equal(grantType, 'refresh_token');
});
test('malformed tokens and raw provider errors are not exposed', async () => {
  await assert.rejects(exchangeSquareCode(config, 'test-code', async () => Response.json({ access_token: 'incomplete' })), /Invalid Square API response/);
  await assert.rejects(exchangeSquareCode(config, 'test-code', async () => new Response('secret-provider-error', { status: 400 })), { message: 'Square API request failed' });
});
test('checks merchant and application identity during introspection', async () => {
  const mock: typeof fetch = async (input, init) => {
    assert.equal(String(input), 'https://connect.squareupsandbox.com/oauth2/token/status');
    assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer access-test');
    return Response.json({ ...token, client_id: 'different-app', scopes: ['MERCHANT_PROFILE_READ'] });
  };
  await assert.rejects(inspectSquareToken(config, token, mock), /identity mismatch/);
  await assert.rejects(inspectSquareToken(config, token, async () => Response.json({ ...token, client_id: config.clientId, merchant_id: 'different-merchant', scopes: ['MERCHANT_PROFILE_READ'] })), /identity mismatch/);
});
test('disconnect uses Square Client authorization and revokes the whole grant', async () => {
  await revokeSquareMerchant(config, token.merchant_id, async (input, init) => {
    assert.equal(String(input), 'https://connect.squareupsandbox.com/oauth2/revoke');
    assert.equal(new Headers(init?.headers).get('Authorization'), 'Client test-secret');
    assert.deepEqual(JSON.parse(String(init?.body)), { client_id: 'app-test', merchant_id: 'merchant-test', revoke_only_access_token: false });
    return Response.json({ success: true });
  });
});
test('location response projects only public location fields', async () => {
  const locations = await listSquareLocations(config, token.access_token, async () =>
    Response.json({ locations: [{ id: 'L1', name: 'Harlem', status: 'ACTIVE', access_token: 'never-return' }] }));
  assert.deepEqual(locations, [{ id: 'L1', name: 'Harlem', status: 'ACTIVE' }]);
});
