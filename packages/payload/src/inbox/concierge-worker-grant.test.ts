import assert from 'node:assert/strict';
import { test } from 'node:test';
import { issueConciergeGrant, verifyConciergeGrant } from './concierge-worker-grant.ts';
const key = new Uint8Array(32).fill(17);
const ring = { current: 'original', keys: new Map([['original', key]]) };
const scope = { tenant: 'atelier', customer: '315', conversation: '815', room: 'isolated-room',
  lease: 'c07e7dd9-ddad-4f08-9480-ac2d535004fb', worker: 'worker-a', mode: 'video', tools: ['catalog-read', 'handoff'] } as const;
const input = { ...scope, tools: [...scope.tools] };
test('worker grant binds one authorized room, tenant, lease, actor and worker to a bounded expiry', () => {
  const token = issueConciergeGrant(ring, input, 1000, 1020);
  assert.deepEqual(verifyConciergeGrant(ring, token, 'worker-a', 1019), { ...input, issued: 1000, expires: 1020 });
  assert.equal(verifyConciergeGrant(ring, token, 'worker-b', 1019), null);
  assert.equal(verifyConciergeGrant(ring, token, 'worker-a', 999), null);
  assert.equal(verifyConciergeGrant(ring, token, 'worker-a', 1020), null);
  assert.throws(() => issueConciergeGrant(ring, input, 1000, 999));
  const long = issueConciergeGrant(ring, input, 1000, 50_000);
  assert.equal(verifyConciergeGrant(ring, long, 'worker-a', 1059)?.expires, 1060);
});
test('tampered payload, unknown key, malformed token and retired key fail closed', () => {
  const token = issueConciergeGrant(ring, input, 1000, 1030);
  const [kid, data, signature] = token.split('.');
  assert.ok(data);
  const altered = Buffer.from(JSON.stringify({ ...input, customer: 'different', issued: 1000, expires: 1030 })).toString('base64url');
  for (const value of [kid + '.' + altered + '.' + signature, 'fake.' + data + '.' + signature, token + '.', 'x'.repeat(2049)]) {
    assert.equal(verifyConciergeGrant(ring, value, 'worker-a', 1001), null);
  }
  const rotated = { current: 'next', keys: new Map([['next', new Uint8Array(32).fill(25)], ['original', key]]) };
  assert.ok(verifyConciergeGrant(rotated, token, 'worker-a', 1001));
  rotated.keys.delete('original');
  assert.equal(verifyConciergeGrant(rotated, token, 'worker-a', 1001), null);
  assert.throws(() => issueConciergeGrant({ current: 'short', keys: new Map([['short', new Uint8Array(4)]]) }, input, 1000, 1030));
});
test('refuses omitted identifiers and never includes extra runtime properties', () => {
  assert.throws(() => issueConciergeGrant(ring, { ...input, room: undefined } as unknown as typeof input, 1000, 1030));
  const scopeWithExtra = { ...input, tokenThatMustNotBePropagated: 'synthetic-example' };
  const token = issueConciergeGrant(ring, scopeWithExtra, 1000, 1030);
  const claims = verifyConciergeGrant(ring, token, 'worker-a', 1001);
  assert.ok(claims);
  assert.equal(Object.hasOwn(claims, 'tokenThatMustNotBePropagated'), false);
});
