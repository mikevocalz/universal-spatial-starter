import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBeforeSend, scrubSnapshotEvent } from './replay-events.ts';
import { sanitizeEvent } from './sanitize.ts';

// Shaped like posthog-js 1.455.4's `$snapshot` capture: _captureSnapshot sends
// $snapshot_bytes, $snapshot_data, $session_id, $window_id, $lib, $lib_version
// and $snapshot_host, and the SDK adds its own properties ($current_url, token,
// distinct_id) before before_send runs.
function snapshotEvent() {
  return {
    uuid: '0190a5e0-0000-7000-8000-000000000001',
    event: '$snapshot',
    timestamp: new Date('2026-11-29T10:00:00Z'),
    properties: {
      token: 'project-token',
      distinct_id: 'usr_1',
      $session_id: '0190a5e0-0000-7000-8000-00000000aaaa',
      $window_id: '0190a5e0-0000-7000-8000-00000000bbbb',
      $lib: 'web',
      $lib_version: '1.455.4',
      $snapshot_host: 'shop.example',
      $snapshot_bytes: 4812,
      $current_url: 'https://shop.example/products/sofa?email=ada%40example.com&utm_source=mail',
      $snapshot_data: [
        {
          type: 4,
          timestamp: 1764410400000,
          data: { href: 'https://shop.example/account/reset-password?token=abc123def456&code=998877&email=ada@example.com&utm_campaign=winter#k=secret', width: 1280, height: 720 },
        },
        { type: 2, timestamp: 1764410400001, cv: '2024-10', data: 'H4sIAAAAAAAAA6tWKkktLlGyUlAqS8wpTlWqBQBGLqf0EwAAAA==' },
        {
          type: 3,
          timestamp: 1764410400002,
          data: { source: 0, adds: [{ parentId: 1, nextId: null, node: { type: 2, tagName: 'div', attributes: { class: 'grid' }, childNodes: [{ type: 3, textContent: 'Sofas', id: 4 }], id: 3 } }], removes: [], texts: [], attributes: [] },
        },
        { type: 3, timestamp: 1764410400003, data: { source: 2, type: 2, id: 3, x: 120, y: 48, pointerType: 0 } },
        { type: 5, timestamp: 1764410400004, data: { tag: '$url_changed', payload: { href: 'https://shop.example/find-order?order=A-1&email=ada@example.com&gclid=xyz' } } },
        {
          type: 6,
          timestamp: 1764410400005,
          data: { plugin: 'rrweb/network@1', payload: { requests: [{ name: 'https://api.shop.example/auth/verify?token=abc123def456', initiatorType: 'fetch', duration: 82 }] } },
        },
      ],
    },
  };
}

test('a $snapshot is dropped whole while the screen is sensitive', () => {
  assert.equal(createBeforeSend(() => true)(snapshotEvent()), null);
});

test('an unknown sensitivity counts as sensitive', () => {
  const send = createBeforeSend(() => {
    throw new Error('no engine');
  });
  assert.equal(send(snapshotEvent()), null);
});

test('otherwise the rrweb payload survives intact and only its URLs are cut', () => {
  const input = snapshotEvent();
  const out = createBeforeSend(() => false)(input);
  assert.ok(out);
  const data = out.properties.$snapshot_data as { data: unknown }[];
  assert.equal(data.length, 6);
  assert.deepEqual(data[1], input.properties.$snapshot_data[1]);
  assert.deepEqual(data[2], input.properties.$snapshot_data[2]);
  assert.deepEqual(data[3], input.properties.$snapshot_data[3]);
  assert.deepEqual(data[0]?.data, { href: 'https://shop.example/account/reset-password?utm_campaign=winter', width: 1280, height: 720 });
  assert.deepEqual((data[4]?.data as { payload: unknown }).payload, { href: 'https://shop.example/find-order?gclid=xyz' });
  const requests = (data[5]?.data as { payload: { requests: { name: string }[] } }).payload.requests;
  assert.equal(requests[0]?.name, 'https://api.shop.example/auth/verify');
  for (const key of ['token', 'distinct_id', '$session_id', '$window_id', '$lib', '$lib_version', '$snapshot_host', '$snapshot_bytes'] as const) {
    assert.equal(out.properties[key], input.properties[key], key);
  }
  assert.equal(out.properties.$current_url, 'https://shop.example/products/sofa?utm_source=mail');
  const text = JSON.stringify(out);
  for (const leak of ['abc123def456', '998877', 'ada@example.com', 'ada%40example.com', 'reset-password?token', 'k=secret', 'order=A-1']) {
    assert.ok(!text.includes(leak), leak);
  }
});

test('the generic scrubber is what used to break replay', () => {
  // Kept as a guard: sanitizeEvent cuts rrweb mutations at depth 3, which is
  // why $snapshot must not go through it.
  const mangled = sanitizeEvent(snapshotEvent()).properties.$snapshot_data as unknown[];
  assert.notDeepEqual(mangled[2], snapshotEvent().properties.$snapshot_data[2]);
  assert.deepEqual(scrubSnapshotEvent(snapshotEvent()).properties.$snapshot_data[2], snapshotEvent().properties.$snapshot_data[2]);
});

test('other events still go through the full scrubber', () => {
  const send = createBeforeSend(() => true);
  const out = send({ event: '$pageview', properties: { token: 't', $current_url: 'https://shop.example/account/reset-password?token=abc123def456', email: 'ada@example.com' } });
  assert.deepEqual(out?.properties, { $current_url: 'https://shop.example/account/reset-password', token: 't' });
  assert.equal(send(null), null);
});
