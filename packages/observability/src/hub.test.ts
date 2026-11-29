import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import {
  captureBoundaryError,
  captureDomainError,
  getObservabilityStatus,
  MAX_QUEUED_CAPTURES,
  registerObservabilitySink,
  resetObservabilityHubForTests,
  setDeviceCapabilities,
  setObservabilityRoute,
  setObservabilityUser,
  subscribeObservabilityStatus,
  withDomainSpan,
} from './hub.ts';
import { setBootStatus } from './boot.ts';
import { hubState, markObservabilityLoading, markObservabilityUnavailable, type CaptureRequest, type ObservabilitySink } from './hub-state.ts';
import { FILTERED, FILTERED_EMAIL } from './scrub.ts';
import { beforeSend } from './sentry/hooks.ts';
import { createSentrySink, type SentryLike } from './sentry/sink.ts';

function fakeSink() {
  const captures: CaptureRequest[] = [];
  const spans: { domain: string; name: string; attributes: Record<string, unknown> }[] = [];
  const tags: Record<string, string>[] = [];
  const users: (string | null)[] = [];
  const sink: ObservabilitySink = {
    capture: (request) => captures.push(request),
    span: (domain, name, attributes, callback) => {
      spans.push({ domain, name, attributes });
      return callback();
    },
    setTags: (t) => tags.push(t),
    setUser: (id) => users.push(id),
  };
  return { sink, captures, spans, tags, users };
}

beforeEach(() => resetObservabilityHubForTests());

test('unconfigured: every helper is a no-op', () => {
  markObservabilityUnavailable('unconfigured');
  assert.equal(getObservabilityStatus(), 'unconfigured');
  assert.doesNotThrow(() => captureDomainError('spatial.webgpu', new Error('x')));
  assert.equal(withDomainSpan('assets.3d', 'load', () => 42), 42);
  assert.doesNotThrow(() => setObservabilityRoute('/a'));
  assert.doesNotThrow(() => setObservabilityUser('u1'));
});

test('captures made while loading are replayed once the sink registers', () => {
  markObservabilityLoading();
  setObservabilityRoute('/products/[slug]?ref=mail');
  setDeviceCapabilities({ webgpu: true, xr: 'quest', foldable: undefined });
  setObservabilityUser('usr_1');
  captureDomainError('spatial.skia', 'canvas lost', { stage: 'init' });
  const fake = fakeSink();
  registerObservabilitySink(fake.sink);
  assert.equal(getObservabilityStatus(), 'ready');
  assert.equal(fake.captures.length, 1);
  assert.equal(fake.captures[0]!.domain, 'spatial.skia');
  assert.equal(fake.captures[0]!.error.message, 'canvas lost');
  assert.deepEqual(fake.tags[0], { route: '/products/[slug]', 'device.webgpu': 'true', 'device.xr': 'quest' });
  assert.deepEqual(fake.users, ['usr_1']);
});

test('the loading queue is bounded', () => {
  markObservabilityLoading();
  for (let i = 0; i < MAX_QUEUED_CAPTURES + 5; i += 1) captureDomainError('assets.3d', new Error(String(i)));
  const fake = fakeSink();
  registerObservabilitySink(fake.sink);
  assert.equal(fake.captures.length, MAX_QUEUED_CAPTURES);
  assert.equal(fake.captures[0]!.error.message, '5');
});

test('a failed init drops the queue', () => {
  markObservabilityLoading();
  captureDomainError('auth', new Error('x'));
  markObservabilityUnavailable('error');
  const fake = fakeSink();
  registerObservabilitySink(fake.sink);
  assert.equal(fake.captures.length, 0);
});

test('context reaches the Sentry event scrubbed', () => {
  // The hub passes context through; the sink puts it in contexts.domain and
  // beforeSend scrubs it with the rest of the event.
  let sent: Record<string, unknown> | undefined;
  const sentry: SentryLike = {
    captureException: (_error, captureContext) => {
      sent = beforeSend({ contexts: captureContext?.contexts, tags: captureContext?.tags })!;
      return 'id';
    },
    startSpan: (_options, callback) => callback(),
    setTags: () => {},
    setUser: () => {},
  };
  registerObservabilitySink(createSentrySink(sentry));
  captureDomainError('auth', new Error('x'), { stage: 'sign-in', token: 'abc', note: 'for a@b.co' });
  assert.deepEqual((sent!.contexts as Record<string, unknown>).domain, { name: 'auth', stage: 'sign-in', token: FILTERED, note: `for ${FILTERED_EMAIL}` });
  assert.deepEqual(sent!.tags, { domain: 'auth' });
});

test('spans pass the domain and drop undefined attributes', async () => {
  const fake = fakeSink();
  registerObservabilitySink(fake.sink);
  const value = await withDomainSpan('assets.3d', 'load model', async () => 'ok', { format: 'glb', size: undefined });
  assert.equal(value, 'ok');
  assert.deepEqual(fake.spans, [{ domain: 'assets.3d', name: 'load model', attributes: { format: 'glb' } }]);
});

test('status listeners hear changes', () => {
  let calls = 0;
  const unsubscribe = subscribeObservabilityStatus(() => (calls += 1));
  markObservabilityLoading();
  registerObservabilitySink(fakeSink().sink);
  unsubscribe();
  markObservabilityUnavailable('error');
  assert.equal(calls, 2);
});

test('non-Error values become Errors', () => {
  const fake = fakeSink();
  registerObservabilitySink(fake.sink);
  captureDomainError('webhooks', { weird: true });
  assert.ok(fake.captures[0]!.error instanceof Error);
});

test('boundary errors carry no domain', () => {
  const fake = fakeSink();
  registerObservabilitySink(fake.sink);
  captureBoundaryError(new Error('render'), { boundary: 'route', digest: '123' });
  assert.equal(fake.captures[0]!.domain, null);
  assert.deepEqual(fake.captures[0]!.context, { boundary: 'route', digest: '123' });
});

test('the browser boot marks an existing hub loading, and a failed SDK load drops what it buffered', () => {
  setBootStatus('loading');
  assert.equal(getObservabilityStatus(), 'loading');
  captureDomainError('cart', new Error('queued'));
  const seen: string[] = [];
  const unsubscribe = subscribeObservabilityStatus(() => seen.push(getObservabilityStatus()));
  setBootStatus('error');
  unsubscribe();
  assert.deepEqual(seen, ['error']);
  const { sink, captures } = fakeSink();
  captureDomainError('cart', new Error('after failure'));
  registerObservabilitySink(sink);
  assert.equal(captures.length, 0);
});

test('a hub created after the boot starts from the boot status', () => {
  const realm = globalThis as { __acmeObservabilityHub?: unknown };
  const existing = realm.__acmeObservabilityHub;
  delete realm.__acmeObservabilityHub;
  try {
    setBootStatus('loading');
    assert.equal(hubState().status, 'loading');
  } finally {
    realm.__acmeObservabilityHub = existing;
  }
});
