import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mediaBytes } from './endpoints.ts';

test('piece exports read only bounded image data from the configured HTTPS CDN', async (t) => {
  const previous = { BUNNY_STORAGE_ZONE: process.env.BUNNY_STORAGE_ZONE, BUNNY_STORAGE_PASSWORD: process.env.BUNNY_STORAGE_PASSWORD, BUNNY_CDN_URL: process.env.BUNNY_CDN_URL };
  Object.assign(process.env, { BUNNY_STORAGE_ZONE: 'fixture-zone', BUNNY_STORAGE_PASSWORD: 'fixture-only', BUNNY_CDN_URL: 'https://cdn.test' });
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jOLcAAAAASUVORK5CYII=', 'base64');
  const stub = t.mock.method(globalThis, 'fetch', async (_input: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(init?.redirect, 'error');
    return new Response(png, { headers: { 'Content-Type': 'image/png' } });
  });
  for (const url of ['http://cdn.test/test.png', '/test.png', 'https://elsewhere.test/test.png']) assert.equal(await mediaBytes({ url }), null);
  assert.equal(stub.mock.callCount(), 0);
  assert.deepEqual(Buffer.from((await mediaBytes({ url: 'https://cdn.test/test.png' }))!), png);
  stub.mock.mockImplementationOnce(async () => { throw Error('redirect rejected'); });
  assert.equal(await mediaBytes({ url: 'https://cdn.test/redirect' }), null);
  stub.mock.mockImplementationOnce(async () => new Response(png, { headers: { 'Content-Type': 'image/png', 'Content-Length': String(12 * 1024 * 1024 + 1) } }));
  assert.equal(await mediaBytes({ url: 'https://cdn.test/too-large.png' }), null);
});
