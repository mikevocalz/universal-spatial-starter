// createAuth against a stubbed fetch: the request Better Auth's client sends
// for each method, and how each reply folds into an AuthResult. No server runs.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { cookiePairs } from './createAuth.ts';
import { createAuth } from './createAuthWeb.ts';
// This test deliberately exercises the published native entry, not its implementation.
// eslint-disable-next-line no-barrel-files/prefer-source-imports
import { createAuth as createNativeAuth } from '../index.native.ts';
import type { PasskeyAuthenticator } from './passkey.ts';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

interface Seen {
  url: string;
  method: string;
  body: string;
  headers: Record<string, string>;
  credentials: string;
}

type Reply = { status: number; body: unknown; headers?: Record<string, string> } | 'network-error';

/** Answers each request with the next reply in the list (the last one repeats). */
function stubFetch(...replies: Reply[]): Seen[] {
  const seen: Seen[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init);
    seen.push({ url: request.url, method: request.method, body: await request.text(), headers: Object.fromEntries(request.headers), credentials: request.credentials });
    const reply = replies[Math.min(seen.length - 1, replies.length - 1)] ?? { status: 200, body: {} };
    if (reply === 'network-error') throw new TypeError('Network request failed');
    return new Response(JSON.stringify(reply.body), { status: reply.status, headers: { 'content-type': 'application/json', ...reply.headers } });
  }) as typeof fetch;
  return seen;
}

const BASE = 'https://shop.example';
const json = (s: Seen | undefined) => JSON.parse(s?.body || 'null') as unknown;

test('email sign-in posts to /sign-in/email under the Payload auth base path', async () => {
  const seen = stubFetch({ status: 200, body: { redirect: false, token: 't', user: { id: '1' } } });
  const result = await createAuth({ baseURL: BASE }).signIn({ method: 'email', email: 'ada@example.com', password: 'correct horse battery' });
  assert.deepEqual(result, { ok: true });
  assert.equal(seen[0]?.method, 'POST');
  assert.equal(seen[0]?.url, `${BASE}/payload-api/auth/sign-in/email`);
  assert.deepEqual(json(seen[0]), { email: 'ada@example.com', password: 'correct horse battery', rememberMe: true });
});

test('a trailing slash on the base URL does not double the path', async () => {
  const seen = stubFetch({ status: 200, body: {} });
  await createAuth({ baseURL: `${BASE}/` }).signOut();
  assert.equal(seen[0]?.url, `${BASE}/payload-api/auth/sign-out`);
});

test('a wrong password comes back as the server code, not thrown', async () => {
  stubFetch({ status: 401, body: { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' } });
  const result = await createAuth({ baseURL: BASE }).signIn({ method: 'email', email: 'ada@example.com', password: 'nope-nope-nope' });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.error.code, 'INVALID_EMAIL_OR_PASSWORD');
  assert.equal(result.error.status, 401);
});

test('an unverified address comes back as EMAIL_NOT_VERIFIED', async () => {
  stubFetch({ status: 403, body: { code: 'EMAIL_NOT_VERIFIED', message: 'Email not verified' } });
  const result = await createAuth({ baseURL: BASE }).signIn({ method: 'email', email: 'ada@example.com', password: 'correct horse battery' });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.error.code, 'EMAIL_NOT_VERIFIED');
});

test('no reply at all reads as NETWORK with status 0', async () => {
  stubFetch('network-error');
  const result = await createAuth({ baseURL: BASE }).signIn({ method: 'email', email: 'ada@example.com', password: 'correct horse battery' });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.error.code, 'NETWORK');
  assert.equal(result.error.status, 0);
});

test('sign-up posts name, email, password and the absolute verification callback', async () => {
  const seen = stubFetch({ status: 200, body: { token: null, user: { id: '1' } } });
  const result = await createAuth({ baseURL: BASE }).signUp({
    email: 'ada@example.com',
    password: 'correct horse battery',
    name: 'Ada',
    callbackURL: `${BASE}/account?verified=1`,
  });
  assert.deepEqual(result, { ok: true });
  assert.equal(seen[0]?.url, `${BASE}/payload-api/auth/sign-up/email`);
  assert.deepEqual(json(seen[0]), { email: 'ada@example.com', password: 'correct horse battery', name: 'Ada', callbackURL: `${BASE}/account?verified=1` });
});

test('sign-up sends only the optional contact value, never phone verification or consent', async () => {
  const seen = stubFetch({ status: 200, body: { token: null, user: { id: '1' } } });
  const result = await createAuth({ baseURL: BASE }).signUp({
    name: 'Ada', email: 'ada@example.com', password: 'correct horse battery', profilePhone: '(212) 555-0123',
  });
  assert.equal(result.ok, true);
  assert.deepEqual(json(seen[0]), { name: 'Ada', email: 'ada@example.com', password: 'correct horse battery', profilePhone: '(212) 555-0123' });
});

test('web social sign-in asks the server for the provider URL with both callbacks', async () => {
  const seen = stubFetch({ status: 200, body: { url: 'https://appleid.apple.com/auth', redirect: false } });
  const result = await createAuth({ baseURL: BASE }).signIn({
    method: 'social',
    provider: 'google',
    callbackURL: `${BASE}/account`,
    errorCallbackURL: `${BASE}/account/sign-in`,
  });
  assert.deepEqual(result, { ok: true });
  assert.equal(seen[0]?.url, `${BASE}/payload-api/auth/sign-in/social`);
  assert.deepEqual(json(seen[0]), { provider: 'google', callbackURL: `${BASE}/account`, errorCallbackURL: `${BASE}/account/sign-in` });
});

test('native id-token sign-in posts the Apple token, nonce and first-time name', async () => {
  const seen = stubFetch({ status: 200, body: { redirect: false, token: 't', user: { id: '1' } } });
  const result = await createAuth({ baseURL: BASE }).signIn({
    method: 'id-token',
    provider: 'apple',
    token: 'header.payload.sig',
    nonce: 'raw-nonce',
    name: { firstName: 'Ada' },
  });
  assert.deepEqual(result, { ok: true });
  assert.deepEqual(json(seen[0]), {
    provider: 'apple',
    idToken: { token: 'header.payload.sig', nonce: 'raw-nonce', user: { name: { firstName: 'Ada' } } },
  });
});

test('a Google id token without nonce or name sends only the token', async () => {
  const seen = stubFetch({ status: 200, body: { redirect: false, token: 't', user: { id: '1' } } });
  await createAuth({ baseURL: BASE }).signIn({ method: 'id-token', provider: 'google', token: 'g' });
  assert.deepEqual(json(seen[0]), { provider: 'google', idToken: { token: 'g' } });
});

test('password reset request carries the absolute reset screen URL', async () => {
  const seen = stubFetch({ status: 200, body: { status: true } });
  const result = await createAuth({ baseURL: BASE }).requestPasswordReset('ada@example.com', `${BASE}/account/reset-password`);
  assert.deepEqual(result, { ok: true });
  assert.equal(seen[0]?.url, `${BASE}/payload-api/auth/request-password-reset`);
  assert.deepEqual(json(seen[0]), { email: 'ada@example.com', redirectTo: `${BASE}/account/reset-password` });
});

test('reset posts the new password with the mail token', async () => {
  const seen = stubFetch({ status: 200, body: { status: true } });
  const result = await createAuth({ baseURL: BASE }).resetPassword('a new long password', 'tok-123');
  assert.deepEqual(result, { ok: true });
  assert.equal(seen[0]?.url, `${BASE}/payload-api/auth/reset-password`);
  assert.deepEqual(json(seen[0]), { newPassword: 'a new long password', token: 'tok-123' });
});

test('an expired reset token comes back as INVALID_TOKEN', async () => {
  stubFetch({ status: 400, body: { code: 'INVALID_TOKEN', message: 'Invalid token' } });
  const result = await createAuth({ baseURL: BASE }).resetPassword('a new long password', 'old');
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.error.code, 'INVALID_TOKEN');
});

test('resend verification posts the address and the return URL', async () => {
  const seen = stubFetch({ status: 200, body: { status: true } });
  await createAuth({ baseURL: BASE }).resendVerification('ada@example.com', `${BASE}/account?verified=1`);
  assert.equal(seen[0]?.url, `${BASE}/payload-api/auth/send-verification-email`);
  assert.deepEqual(json(seen[0]), { email: 'ada@example.com', callbackURL: `${BASE}/account?verified=1` });
});

function fakeAuthenticator(overrides: Partial<PasskeyAuthenticator> = {}): PasskeyAuthenticator & { seen: unknown[] } {
  const seen: unknown[] = [];
  return {
    seen,
    get: async (options) => {
      seen.push(options);
      return { id: 'cred', rawId: 'cred', type: 'public-key', response: { clientDataJSON: 'c', authenticatorData: 'a', signature: 's' }, clientExtensionResults: {} };
    },
    create: async (options) => {
      seen.push(options);
      return { id: 'cred', rawId: 'cred', type: 'public-key', response: { clientDataJSON: 'c', attestationObject: 'o' }, clientExtensionResults: {} };
    },
    ...overrides,
  };
}

test('native passkey sign-in: options, the platform sheet, then verify-authentication', async () => {
  const seen = stubFetch(
    { status: 200, body: { challenge: 'ch', rpId: 'shop.example', allowCredentials: [] } },
    { status: 200, body: { session: { id: 's' }, user: { id: '1' } } },
  );
  const authenticator = fakeAuthenticator();
  const result = await createNativeAuth({ baseURL: BASE, passkeyAuthenticator: authenticator }).signIn({ method: 'passkey' });
  assert.deepEqual(result, { ok: true });
  assert.equal(seen[0]?.method, 'GET');
  assert.equal(seen[0]?.url, `${BASE}/payload-api/auth/passkey/generate-authenticate-options`);
  assert.deepEqual(authenticator.seen[0], { challenge: 'ch', rpId: 'shop.example', allowCredentials: [] });
  assert.equal(seen[1]?.url, `${BASE}/payload-api/auth/passkey/verify-authentication`);
  // clientExtensionResults stays on the device, as @better-auth/passkey's browser client does.
  assert.deepEqual(json(seen[1]), {
    response: { id: 'cred', rawId: 'cred', type: 'public-key', response: { clientDataJSON: 'c', authenticatorData: 'a', signature: 's' } },
  });
});

test('closing the native passkey sheet is CANCELLED and sends nothing to verify', async () => {
  const seen = stubFetch({ status: 200, body: { challenge: 'ch', rpId: 'shop.example' } });
  const authenticator = fakeAuthenticator({ get: async () => Promise.reject(Object.assign(new Error('closed'), { code: 'CANCELLED' })) });
  const result = await createNativeAuth({ baseURL: BASE, passkeyAuthenticator: authenticator }).signIn({ method: 'passkey' });
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.error.code, 'CANCELLED');
  assert.equal(seen.length, 1);
});

test('native passkey enrolment registers with the chosen name', async () => {
  const seen = stubFetch({ status: 200, body: { challenge: 'ch', rp: { id: 'shop.example', name: 'ATELIER' } } }, { status: 200, body: { id: 'pk1' } });
  const result = await createNativeAuth({ baseURL: BASE, passkeyAuthenticator: fakeAuthenticator() }).addPasskey('iPhone');
  assert.deepEqual(result, { ok: true });
  assert.equal(seen[0]?.url, `${BASE}/payload-api/auth/passkey/generate-register-options?name=iPhone`);
  assert.equal(seen[1]?.url, `${BASE}/payload-api/auth/passkey/verify-registration`);
  assert.deepEqual(json(seen[1]), { response: { id: 'cred', rawId: 'cred', type: 'public-key', response: { clientDataJSON: 'c', attestationObject: 'o' } }, name: 'iPhone' });
});

test('enrolling without a session stops at the options call with 401', async () => {
  const seen = stubFetch({ status: 401, body: { code: 'UNAUTHORIZED', message: 'Unauthorized' } });
  const result = await createNativeAuth({ baseURL: BASE, passkeyAuthenticator: fakeAuthenticator() }).addPasskey();
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.error.status, 401);
  assert.equal(seen.length, 1);
});

test('listPasskeys keeps ids and names and drops malformed rows', async () => {
  const seen = stubFetch({
    status: 200,
    body: [{ id: 'a', name: 'iPhone', createdAt: '2026-11-29T00:00:00.000Z' }, { id: 'b', name: '' }, { name: 'no id' }],
  });
  const result = await createAuth({ baseURL: BASE }).listPasskeys();
  assert.equal(seen[0]?.url, `${BASE}/payload-api/auth/passkey/list-user-passkeys`);
  assert.deepEqual(result, {
    ok: true,
    data: [
      { id: 'a', name: 'iPhone', createdAt: '2026-11-29T00:00:00.000Z' },
      { id: 'b', name: undefined, createdAt: undefined },
    ],
  });
});

test('web sends no Authorization or Origin of its own and has no session headers to hand out', async () => {
  const seen = stubFetch({ status: 200, body: {} });
  const auth = createAuth({ baseURL: BASE });
  await auth.signIn({ method: 'email', email: 'ada@example.com', password: 'correct horse battery' });
  assert.equal(seen[0]?.headers.authorization, undefined);
  assert.equal(seen[0]?.headers.origin, undefined);
  assert.deepEqual(await auth.sessionHeaders(), {});
});

function memoryStore(initial: string | null = null) {
  let token = initial;
  return {
    get: () => token,
    set: (next: string) => {
      token = next;
    },
    clear: () => {
      token = null;
    },
    peek: () => token,
  };
}

test('native keeps the set-auth-token from sign-in and sends it as a bearer with the app origin', async () => {
  const store = memoryStore();
  const seen = stubFetch(
    { status: 200, body: { redirect: false, token: 'tok-1', user: { id: 1 } }, headers: { 'set-auth-token': 'tok-1' } },
    { status: 200, body: [] },
  );
  const auth = createNativeAuth({ baseURL: BASE, tokenStore: store, appOrigin: 'spatialstarter://' });
  await auth.signIn({ method: 'email', email: 'ada@example.com', password: 'correct horse battery' });
  assert.equal(store.peek(), 'tok-1');
  assert.equal(seen[0]?.headers.origin, 'spatialstarter://');
  // No cookie jar on native: the bearer token is the only credential.
  assert.equal(seen[0]?.credentials, 'omit');
  await auth.listPasskeys();
  assert.equal(seen[1]?.headers.authorization, 'Bearer tok-1');
  assert.equal(seen[1]?.headers.origin, 'spatialstarter://');
  assert.deepEqual(await auth.sessionHeaders(), { origin: 'spatialstarter://', authorization: 'Bearer tok-1' });
});

test('native sign-out forgets the token even when the server call fails', async () => {
  const store = memoryStore('tok-1');
  const seen = stubFetch('network-error');
  const result = await createNativeAuth({ baseURL: BASE, tokenStore: store, appOrigin: 'spatialstarter://' }).signOut();
  assert.equal(result.ok, false);
  assert.equal(seen[0]?.url, `${BASE}/payload-api/auth/sign-out`);
  assert.equal(store.peek(), null);
});

test('native passkey carries the challenge cookie from the options reply to verification', async () => {
  const store = memoryStore('tok-1');
  const seen = stubFetch(
    { status: 200, body: { challenge: 'ch', rpId: 'shop.example' }, headers: { 'set-cookie': 'better-auth.better-auth-passkey=abc.sig; Path=/; HttpOnly; SameSite=Lax' } },
    { status: 200, body: { session: { id: 's' } } },
  );
  await createNativeAuth({ baseURL: BASE, tokenStore: store, appOrigin: 'spatialstarter://', passkeyAuthenticator: fakeAuthenticator() }).signIn({ method: 'passkey' });
  assert.equal(seen[1]?.url, `${BASE}/payload-api/auth/passkey/verify-authentication`);
  assert.equal(seen[1]?.headers.cookie, 'better-auth.better-auth-passkey=abc.sig');
  assert.equal(seen[1]?.headers.authorization, 'Bearer tok-1');
});

test('cookiePairs keeps name=value pairs from a comma-joined Set-Cookie', () => {
  assert.equal(cookiePairs('a=1; Path=/; Expires=Wed, 21 Oct 2026 07:28:00 GMT, b=2; HttpOnly'), 'a=1; b=2');
  assert.equal(cookiePairs(null), '');
});

test('the native client cannot fall back to browser WebAuthn when the system sheet is unavailable', async () => {
  const seen = stubFetch();
  const auth = createNativeAuth({ baseURL: BASE, appOrigin: 'spatialstarter://' });
  for (const result of [await auth.signIn({ method: 'passkey' }), await auth.addPasskey()]) {
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.error.code, 'PASSKEY_UNAVAILABLE');
  }
  assert.deepEqual(seen, []);
});
