import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { crossSiteWrite } from '../handler.ts';
import { readAuthEnv } from '../auth/env.ts';
import { issueUploadToken, readUploadToken } from '../storage/stagedUpload.ts';
import { STAGED_UPLOAD_MAX_BYTES } from '../storage/stagedUploadLimits.ts';

const OPTIONS = { allowedOrigins: ['http://localhost:3000', 'spatialstarter://'], authPath: '/payload-api/auth' };
const req = (method: string, path: string, headers: Record<string, string> = {}) => new Request(`http://localhost:3000${path}`, { method, headers });

describe('crossSiteWrite', () => {
  it('lets reads and Better Auth routes through', () => {
    assert.equal(crossSiteWrite(req('GET', '/payload-api/wishlists/mine', { origin: 'https://evil.example' }), OPTIONS), false);
    assert.equal(crossSiteWrite(req('POST', '/payload-api/auth/sign-in/email', { origin: 'https://appleid.apple.com' }), OPTIONS), false);
  });

  it('refuses a write from an origin it does not trust', () => {
    assert.equal(crossSiteWrite(req('POST', '/payload-api/wishlists/toggle', { origin: 'https://evil.example' }), OPTIONS), true);
    assert.equal(crossSiteWrite(req('PATCH', '/payload-api/users/1', { origin: 'https://evil.example' }), OPTIONS), true);
  });

  it('lets the storefront and the native app write', () => {
    assert.equal(crossSiteWrite(req('POST', '/payload-api/wishlists/toggle', { origin: 'http://localhost:3000' }), OPTIONS), false);
    assert.equal(crossSiteWrite(req('POST', '/payload-api/wishlists/toggle', { origin: 'spatialstarter://' }), OPTIONS), false);
  });

  it('judges a write with no Origin by bearer token and Sec-Fetch-Site', () => {
    assert.equal(crossSiteWrite(req('POST', '/payload-api/wishlists/toggle', { authorization: 'Bearer abc' }), OPTIONS), false);
    assert.equal(crossSiteWrite(req('POST', '/payload-api/wishlists/toggle', { 'sec-fetch-site': 'cross-site' }), OPTIONS), true);
    assert.equal(crossSiteWrite(req('POST', '/payload-api/wishlists/toggle', { 'sec-fetch-site': 'same-origin' }), OPTIONS), false);
  });
});

describe('readAuthEnv in production', () => {
  const base = { NODE_ENV: 'production', BETTER_AUTH_SECRET: 'placeholder', BETTER_AUTH_URL: 'https://shop.example.com' };
  it('starts with an https URL and a secret', () => {
    assert.equal(readAuthEnv(base).baseURL, 'https://shop.example.com');
  });
  it('refuses a missing or plain-http URL and a missing secret', () => {
    assert.throws(() => readAuthEnv({ ...base, BETTER_AUTH_URL: undefined }), /BETTER_AUTH_URL is required/);
    assert.throws(() => readAuthEnv({ ...base, BETTER_AUTH_URL: 'http://shop.example.com' }), /https/);
    assert.throws(() => readAuthEnv({ ...base, BETTER_AUTH_URL: 'not a url' }), /not a valid URL/);
    assert.throws(() => readAuthEnv({ ...base, BETTER_AUTH_SECRET: '' }), /BETTER_AUTH_SECRET/);
  });
  it('trusts the production project domain and keeps preview hosts scoped to preview', () => {
    const deployment = {
      ...base, VERCEL_PROJECT_PRODUCTION_URL: 'shop.vercel.app', VERCEL_URL: 'shop-build.vercel.app',
      VERCEL_BRANCH_URL: 'shop-branch.vercel.app', BETTER_AUTH_TRUSTED_ORIGINS: 'https://www.shop.test',
    };
    assert.deepEqual(readAuthEnv({ ...deployment, VERCEL_ENV: 'production' }).trustedOrigins,
      ['https://www.shop.test', 'https://shop.vercel.app']);
    assert.deepEqual(readAuthEnv({ ...deployment, VERCEL_ENV: 'preview' }).trustedOrigins,
      ['https://www.shop.test', 'https://shop-build.vercel.app', 'https://shop-branch.vercel.app']);
  });
  it('defaults to the local storefront in development', () => {
    assert.equal(readAuthEnv({}).baseURL, 'http://localhost:3000');
  });
});

describe('staged upload tokens', () => {
  const secret = 'test-only-secret';
  it('round-trips for the same user and refuses another user', () => {
    const { token, upload } = issueUploadToken({ user: 7, size: 10, now: 0, secret });
    assert.deepEqual(readUploadToken(token, { user: 7, now: 1, secret }), upload);
    assert.equal(readUploadToken(token, { user: 8, now: 1, secret }), null);
    assert.equal(readUploadToken(token, { user: 7, now: upload.expires, secret }), null);
    assert.equal(readUploadToken(`${token}x`, { user: 7, now: 1, secret }), null);
  });
  it('refuses sizes outside 1 byte to the model cap', () => {
    assert.throws(() => issueUploadToken({ user: 7, size: 0, now: 0, secret }), RangeError);
    assert.throws(() => issueUploadToken({ user: 7, size: STAGED_UPLOAD_MAX_BYTES + 1, now: 0, secret }), RangeError);
  });
});
