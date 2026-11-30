import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mediaBytes } from './endpoints.ts';

const origin = 'https://atelier-media.example.invalid';
const ONE_PIXEL = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jOLcAAAAASUVORK5CYII=', 'base64'));
const IMAGE_LIMIT = 12 * 1024 * 1024;

test('design exports accept bounded HTTPS CDN images and omit invalid media', async (t) => {
  const original = Object.fromEntries(['BUNNY_STORAGE_ZONE', 'BUNNY_STORAGE_PASSWORD', 'BUNNY_CDN_URL'].map((key) => [key, process.env[key]]));
  t.after(() => {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  Object.assign(process.env, { BUNNY_STORAGE_ZONE: 'fixture', BUNNY_STORAGE_PASSWORD: 'unused-fixture', BUNNY_CDN_URL: origin });
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url: URL, init?: RequestInit) => {
    assert.equal(url.origin, origin);
    assert.equal(init?.redirect, 'error');
    if (url.pathname === '/redirect.png') throw new TypeError('redirect not followed');
    if (url.pathname === '/declared-oversize.png') return new Response(ONE_PIXEL, { headers: { 'content-type': 'image/png', 'content-length': String(IMAGE_LIMIT + 1) } });
    if (url.pathname === '/stream-oversize.png') {
      const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array(IMAGE_LIMIT + 1)); controller.close(); } });
      return new Response(stream, { headers: { 'content-type': 'image/png' } });
    }
    return new Response(ONE_PIXEL, { headers: { 'content-type': 'image/png' } });
  });
  for (const url of ['/relative.png', 'http://atelier-media.example.invalid/insecure.png', 'https://other.example.invalid/wrong-host.png']) {
    assert.equal(await mediaBytes({ url }), null);
  }
  assert.equal(fetchMock.mock.callCount(), 0);
  for (const path of ['/redirect.png', '/declared-oversize.png', '/stream-oversize.png']) {
    assert.equal(await mediaBytes({ url: origin + path }), null);
  }
  assert.deepEqual(await mediaBytes({ url: `${origin}/valid.png` }), ONE_PIXEL);
});
