import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exchangeSquareCode, newSquareState, squareAuthorizationURL, squareStateDigest, squareReadScopes } from './oauth.ts';

const config = { environment: 'sandbox', clientId: 'app-test', clientSecret: 'not-a-real-secret' } as const;
test('Square consent uses fixed sandbox origin, read scopes and no secret', () => {
  const state = newSquareState();
  const url = new URL(squareAuthorizationURL(config, state));
  assert.equal(url.origin, 'https://connect.squareupsandbox.com');
  assert.equal(url.searchParams.get('state'), state);
  assert.equal(url.searchParams.get('scope'), squareReadScopes.join(' '));
  assert.equal(url.searchParams.has('client_secret'), false);
  assert.notEqual(squareStateDigest(state), state);
  assert.notEqual(newSquareState(), state);
});
test('token exchange uses fixed provider URL and rejects invalid token payload', async () => {
  const mock: typeof fetch = async (input, init) => {
    assert.equal(String(input), 'https://connect.squareupsandbox.com/oauth2/token');
    assert.equal(init?.redirect, 'error');
    assert.equal(JSON.parse(String(init?.body)).grant_type, 'authorization_code');
    return Response.json({ access_token: 'incomplete' });
  };
  await assert.rejects(exchangeSquareCode(config, 'test-code', mock), /Invalid Square token response/);
});
test('provider errors are not echoed', async () => {
  const mock: typeof fetch = async () => new Response('sensitive-provider-error', { status: 400 });
  await assert.rejects(exchangeSquareCode(config, 'test-code', mock), { message: 'Square token exchange failed' });
});
