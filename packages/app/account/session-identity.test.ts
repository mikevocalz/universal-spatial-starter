// The identity relay: which session reads reach the provider sinks, and what
// the Sentry sink sends. Driven with plain session snapshots, no React.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerObservabilitySink, resetObservabilityHubForTests, setObservabilityUser } from '@acme/observability/hub';
import { createBillingIdentity } from './billing-identity.ts';
import { posthogIdentity, revenueCatIdentity, sentryIdentity } from './identity-sinks.ts';
import { createIdentityRelay, identityFromSession, type IdentityChange } from './session-identity.ts';

const user = (id: string) => ({ user: { id }, isPending: false, error: null });
const signedOut = { user: null, isPending: false, error: null };

test('a pending read or a failed read is unknown, never a sign-out', () => {
  assert.equal(identityFromSession({ user: null, isPending: true, error: null }), undefined);
  assert.equal(identityFromSession({ user: null, isPending: false, error: new Error('offline') }), undefined);
  assert.equal(identityFromSession(signedOut), null);
  assert.equal(identityFromSession(user('usr_1')), 'usr_1');
  // A user from the cache still counts while a refetch fails.
  assert.equal(identityFromSession({ user: { id: 'usr_1' }, isPending: false, error: new Error('offline') }), 'usr_1');
});

test('only confirmed changes reach the sinks, with the previous id', () => {
  const seen: IdentityChange[] = [];
  const relay = createIdentityRelay([(change) => seen.push(change)]);
  relay.publish(undefined);
  relay.publish(null);
  relay.publish(null);
  relay.publish(undefined);
  relay.publish('usr_1');
  relay.publish('usr_1');
  relay.publish(null);
  relay.publish('usr_2');
  relay.publish('usr_3');
  assert.deepEqual(seen, [
    { userId: null, previous: undefined },
    { userId: 'usr_1', previous: null },
    { userId: null, previous: 'usr_1' },
    { userId: 'usr_2', previous: null },
    { userId: 'usr_3', previous: 'usr_2' },
  ]);
  assert.equal(relay.current(), 'usr_3');
});

test('a sink that throws does not stop the others hearing a sign-out', () => {
  const warnings: string[] = [];
  const heard: (string | null)[] = [];
  const relay = createIdentityRelay(
    [
      () => {
        throw new Error('boom');
      },
      ({ userId }) => heard.push(userId),
    ],
    (message) => warnings.push(message),
  );
  relay.publish('usr_1');
  relay.publish(null);
  assert.deepEqual(heard, ['usr_1', null]);
  assert.equal(warnings.length, 2);
  assert.match(warnings[1] ?? '', /sign-out/);
});

test('Sentry: the hub gets the id on sign-in and null on sign-out, replayed to an SDK that loads later', () => {
  resetObservabilityHubForTests();
  const relay = createIdentityRelay([sentryIdentity(setObservabilityUser)]);
  // Signed in before the SDK chunk loaded (web loads Sentry after load).
  relay.publish('usr_1');
  const users: (string | null)[] = [];
  registerObservabilitySink({ capture: () => undefined, span: (_d, _n, _a, callback) => callback(), setTags: () => undefined, setUser: (id) => users.push(id) });
  relay.publish(null);
  relay.publish('usr_2');
  assert.deepEqual(users, ['usr_1', null, 'usr_2']);
  resetObservabilityHubForTests();
});

function posthogTarget(calls: string[]) {
  return posthogIdentity({
    identify: (id) => calls.push(`identify ${id}`),
    reset: () => calls.push('reset'),
    resetIfIdentified: () => calls.push('resetIfIdentified'),
  });
}

test('PostHog: identify on sign-in, reset on sign-out, reset before switching accounts', () => {
  const calls: string[] = [];
  const relay = createIdentityRelay([posthogTarget(calls)]);
  // App start signed out: only the stale-identity check, never an unconditional reset.
  relay.publish(null);
  assert.deepEqual(calls.splice(0), ['resetIfIdentified']);
  relay.publish('usr_1');
  relay.publish(null);
  relay.publish('usr_2');
  relay.publish('usr_3');
  assert.deepEqual(calls, ['identify usr_1', 'reset', 'identify usr_2', 'reset', 'identify usr_3']);
});

test('PostHog: a session restored at app start identifies without a reset', () => {
  const calls: string[] = [];
  const relay = createIdentityRelay([posthogTarget(calls)]);
  relay.publish(undefined);
  relay.publish('usr_1');
  assert.deepEqual(calls, ['identify usr_1']);
});

test('PostHog: a pending or failed read never resets; only the first confirmed sign-out checks for a stale identity', () => {
  const calls: string[] = [];
  const relay = createIdentityRelay([posthogTarget(calls)]);
  relay.publish(identityFromSession({ user: null, isPending: true, error: null }));
  relay.publish(identityFromSession({ user: null, isPending: false, error: new Error('offline') }));
  assert.deepEqual(calls, []);
  relay.publish(identityFromSession(signedOut));
  relay.publish(identityFromSession({ user: null, isPending: false, error: new Error('offline') }));
  assert.deepEqual(calls, ['resetIfIdentified']);
});

test('RevenueCat: the billing holder starts unknown, then follows sign-in, sign-out and an account switch, once per change', () => {
  const holder = createBillingIdentity();
  let notified = 0;
  const unsubscribe = holder.subscribe(() => {
    notified += 1;
  });
  const relay = createIdentityRelay([revenueCatIdentity(holder.set)]);
  const seen: (string | null | undefined)[] = [holder.get()];
  relay.publish(null);
  seen.push(holder.get());
  relay.publish('usr_1');
  seen.push(holder.get());
  relay.publish(undefined); // a refetch that failed is not a sign-out
  seen.push(holder.get());
  relay.publish('usr_2');
  seen.push(holder.get());
  relay.publish(null);
  seen.push(holder.get());
  // undefined until the first confirmed read, so the store can tell "signed out" from "not known yet".
  assert.deepEqual(seen, [undefined, null, 'usr_1', 'usr_1', 'usr_2', null]);
  assert.equal(notified, 4);
  unsubscribe();
  relay.publish('usr_3');
  assert.equal(notified, 4);
});
