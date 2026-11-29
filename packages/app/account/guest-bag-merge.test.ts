// The guest bag merge against a mocked fetch, written to docs/evidence/W4/CONTRACT.md
// ("Guest bag merge"): what goes on the wire, which replies are retried with
// the same key, and that one bag merges once.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_LINE_QUANTITY, bagActionFor, bagAfterMerge, bagFingerprint, bagFromReply, createGuestBagMerger, mergeGuestBag, mergeLines, pendingMergeFor, type MergeTransport } from './guest-bag-merge.ts';

interface Call {
  url: string;
  init: RequestInit;
}

type Reply = number | 'throw' | { status: number; retryAfter?: string; body?: unknown };

const ACCOUNT_BAG = {
  bag: {
    id: 'b1',
    items: [
      { productId: 'alma-chair', variantId: 'leather-cognac', quantity: 2 },
      { productId: 'arc-sofa', variantId: 'boucle-ivory', quantity: 1 },
      { productId: 'side-table', quantity: 1 },
    ],
  },
  merged: 2,
};

function transport(replies: Reply[], extra: Partial<MergeTransport> = {}): { t: MergeTransport; calls: Call[]; sleeps: number[] } {
  const calls: Call[] = [];
  const sleeps: number[] = [];
  const t: MergeTransport = {
    url: 'https://shop.example/payload-api/bags/merge',
    fetch: async (url, init) => {
      calls.push({ url, init });
      const reply = replies[Math.min(calls.length - 1, replies.length - 1)] ?? 200;
      if (reply === 'throw') throw new TypeError('Network request failed');
      if (typeof reply === 'number') return new Response(JSON.stringify(reply === 200 ? ACCOUNT_BAG : {}), { status: reply });
      return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status, headers: reply.retryAfter ? { 'retry-after': reply.retryAfter } : {} });
    },
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    ...extra,
  };
  return { t, calls, sleeps };
}

const LINES = [
  { slug: 'arc-sofa', material: 'boucle-ivory', quantity: 1 },
  { slug: 'alma-chair', material: 'leather-cognac', quantity: 2 },
];
const headerOf = (call: Call | undefined, name: string) => (call?.init.headers as Record<string, string> | undefined)?.[name];

test('posts the contract body with an Idempotency-Key and reads back the account bag', async () => {
  const { t, calls } = transport([200]);
  const outcome = await mergeGuestBag(mergeLines(LINES), 'k1', t);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.url, 'https://shop.example/payload-api/bags/merge');
  assert.equal(calls[0]?.init.method, 'POST');
  assert.equal(headerOf(calls[0], 'idempotency-key'), 'k1');
  assert.equal(headerOf(calls[0], 'content-type'), 'application/json');
  assert.deepEqual(JSON.parse(String(calls[0]?.init.body)), {
    items: [
      { productId: 'alma-chair', variantId: 'leather-cognac', quantity: 2 },
      { productId: 'arc-sofa', variantId: 'boucle-ivory', quantity: 1 },
    ],
  });
  assert.deepEqual(outcome, {
    kind: 'merged',
    attempts: 1,
    bag: [
      { slug: 'alma-chair', material: 'leather-cognac', quantity: 2 },
      { slug: 'arc-sofa', material: 'boucle-ivory', quantity: 1 },
      { slug: 'side-table', material: '', quantity: 1 },
    ],
  });
});

test('an empty bag sends nothing', async () => {
  const { t, calls } = transport([200]);
  assert.deepEqual(await mergeGuestBag([], 'k', t), { kind: 'empty' });
  assert.equal(calls.length, 0);
});

test('503 retries with the same key and doubling backoff', async () => {
  const { t, calls, sleeps } = transport([503, 503, 200]);
  const outcome = await mergeGuestBag(mergeLines(LINES), 'same-key', t);
  assert.equal(outcome.kind, 'merged');
  assert.equal(outcome.kind === 'merged' ? outcome.attempts : 0, 3);
  assert.deepEqual(calls.map((c) => headerOf(c, 'idempotency-key')), ['same-key', 'same-key', 'same-key']);
  assert.deepEqual(sleeps, [500, 1000]);
});

test('no reply is never retried in the same run: the server may already have added the lines', async () => {
  const { t, calls } = transport(['throw', 200]);
  assert.deepEqual(await mergeGuestBag(mergeLines(LINES), 'k', t), { kind: 'failed', attempts: 1, status: 0, retryable: true });
  assert.equal(calls.length, 1);
});

test('every request carries a timeout signal', async () => {
  const { t, calls } = transport([200]);
  await mergeGuestBag(mergeLines(LINES), 'k', t);
  assert.ok(calls[0]?.init.signal instanceof AbortSignal);
});

test('429 waits for Retry-After, capped at 30 seconds', async () => {
  const { t, sleeps } = transport([{ status: 429, retryAfter: '2' }, { status: 429, retryAfter: '600' }, 200]);
  await mergeGuestBag(mergeLines(LINES), 'k', t);
  assert.deepEqual(sleeps, [2000, 30000]);
});

test('500, 502 and 504 are not retried: a reply that may follow a commit could double the quantities', async () => {
  for (const status of [500, 502, 504]) {
    const { t, calls } = transport([status]);
    assert.deepEqual(await mergeGuestBag(mergeLines(LINES), 'k', t), { kind: 'failed', attempts: 1, status, retryable: true });
    assert.equal(calls.length, 1);
  }
});

test('401 and 400 stop at once', async () => {
  for (const status of [401, 400]) {
    const { t, calls } = transport([status]);
    assert.deepEqual(await mergeGuestBag(mergeLines(LINES), 'k', t), { kind: 'failed', attempts: 1, status, retryable: false });
    assert.equal(calls.length, 1);
  }
});

test('gives up after maxAttempts and says a later retry may work', async () => {
  const { t, calls } = transport([503], { maxAttempts: 3 });
  assert.deepEqual(await mergeGuestBag(mergeLines(LINES), 'k', t), { kind: 'failed', attempts: 3, status: 503, retryable: true });
  assert.equal(calls.length, 3);
});

test('native session headers (bearer, origin) go on every attempt', async () => {
  const { t, calls } = transport([503, 200], { headers: async () => ({ authorization: 'Bearer tok', origin: 'spatialstarter://' }) });
  await mergeGuestBag(mergeLines(LINES), 'k', t);
  assert.deepEqual(calls.map((c) => headerOf(c, 'authorization')), ['Bearer tok', 'Bearer tok']);
  assert.equal(headerOf(calls[1], 'origin'), 'spatialstarter://');
});

test('web passes credentials: include so the first-party cookie goes along', async () => {
  const { t, calls } = transport([200], { credentials: 'include' });
  await mergeGuestBag(mergeLines(LINES), 'k', t);
  assert.equal(calls[0]?.init.credentials, 'include');
});

test('mergeLines drops malformed lines, caps quantity at 99 and sorts, so line order does not change the key', () => {
  const messy = [...LINES, { slug: '', material: 'x', quantity: 1 }, { slug: 'y', material: 'z', quantity: 0 }, { slug: 'y', material: 'z', quantity: 1.5 }];
  assert.deepEqual(mergeLines(messy), mergeLines([...LINES].reverse()));
  assert.equal(bagFingerprint(mergeLines(LINES)), bagFingerprint(mergeLines([...LINES].reverse())));
  assert.equal(mergeLines([{ slug: 'a', material: 'b', quantity: 400 }])[0]?.quantity, MAX_LINE_QUANTITY);
  assert.deepEqual(mergeLines([{ slug: 'a', material: '', quantity: 1 }]), [{ productId: 'a', quantity: 1 }]);
});

test('one key per guest bag: kept for the same person and lines, new for a new person or changed lines', () => {
  let n = 0;
  const mint = () => `k${(n += 1)}`;
  const lines = mergeLines(LINES);
  const first = pendingMergeFor('u1', lines, null, mint);
  assert.equal(first.key, 'bag-merge-k1');
  assert.equal(pendingMergeFor('u1', lines, first, mint), first);
  assert.equal(pendingMergeFor('u2', lines, first, mint).key, 'bag-merge-k2');
  assert.equal(pendingMergeFor('u1', mergeLines([{ slug: 'arc-sofa', material: 'boucle-ivory', quantity: 2 }]), first, mint).key, 'bag-merge-k3');
});

test('bagFromReply keeps well-formed items and tolerates a missing bag', () => {
  assert.deepEqual(bagFromReply({ bag: { items: [{ productId: 'a', quantity: 0 }, { productId: 'b', quantity: 1 }, 'x'] } }), [{ slug: 'b', material: '', quantity: 1 }]);
  assert.equal(bagFromReply(null), null);
  assert.equal(bagFromReply({}), null);
});

test('mergeOnce: the session hook firing twice while the first post is in flight still posts once', async () => {
  const { t, calls } = transport([200]);
  const mergeOnce = createGuestBagMerger(() => t);
  const lines = mergeLines(LINES);
  const first = mergeOnce(lines, 'k');
  const second = mergeOnce(lines, 'k');
  assert.equal(first, second);
  await first;
  assert.equal(calls.length, 1);
});

test('mergeOnce forgets a settled key, so a later sign-in with a new guest bag posts again', async () => {
  const { t, calls } = transport([200]);
  const mergeOnce = createGuestBagMerger(() => t);
  const lines = mergeLines(LINES);
  await mergeOnce(lines, 'k1');
  await mergeOnce(lines, 'k2');
  assert.equal(calls.length, 2);
  assert.equal(mergeOnce([], 'k3'), undefined);
});

test('bagActionFor: only a guest bag with lines merges; an account bag never posts again', () => {
  assert.equal(bagActionFor('u1', null, 2), 'merge');
  assert.equal(bagActionFor('u1', null, 0), 'claim');
  assert.equal(bagActionFor('u1', 'u1', 3), 'none');
  assert.equal(bagActionFor('u2', 'u1', 3), 'clear');
  assert.equal(bagActionFor(null, 'u1', 3), 'clear');
  assert.equal(bagActionFor(null, null, 3), 'none');
});

test('a 2xx without a readable bag still counts as merged, with no bag to install', async () => {
  const { t } = transport([{ status: 200, body: { ok: true } }]);
  const outcome = await mergeGuestBag(mergeLines(LINES), 'k', t);
  assert.deepEqual(outcome, { kind: 'merged', attempts: 1, bag: null });
});

test('a session change during backoff cancels the next attempt', async () => {
  let current = true;
  const { t, calls } = transport([503, 200], { stillCurrent: () => current, sleep: async () => { current = false; } });
  assert.deepEqual(await mergeGuestBag(mergeLines(LINES), 'k', t), { kind: 'cancelled', attempts: 1 });
  assert.equal(calls.length, 1);
});

test('bagAfterMerge keeps edits made while the merge was in flight', () => {
  const sent = [{ slug: 'arc-sofa', material: 'boucle-ivory', quantity: 1 }];
  const account = [
    { slug: 'arc-sofa', material: 'boucle-ivory', quantity: 3 },
    { slug: 'side-table', material: '', quantity: 1 },
  ];
  const current = [
    { slug: 'arc-sofa', material: 'boucle-ivory', quantity: 1 },
    { slug: 'alma-chair', material: 'leather-cognac', quantity: 2 },
  ];
  assert.deepEqual(bagAfterMerge(account, sent, current), [...account, { slug: 'alma-chair', material: 'leather-cognac', quantity: 2 }]);
  assert.deepEqual(bagAfterMerge(account, sent, sent), account);
  assert.deepEqual(bagAfterMerge(null, sent, current), current);
});
