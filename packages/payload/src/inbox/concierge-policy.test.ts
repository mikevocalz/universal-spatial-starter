import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateAdmission, evaluateLiveStop } from './concierge-policy.ts';

const admission = {
  authenticated: true, mode: 'video' as const, available: true,
  activeLiveSession: false, usageVerified: true,
  remainingBudgetMicros: 1_000_000, estimatedLeaseMicros: 900_000,
};

test('every communication mode requires authentication', () => {
  for (const mode of ['text', 'voice', 'video', 'human'] as const) {
    assert.deepEqual(evaluateAdmission({ ...admission, mode, authenticated: false }), { allowed: false, reason: 'sign-in' });
  }
});

test('text and human modes never reserve live AI spend', () => {
  for (const mode of ['text', 'human'] as const) {
    assert.deepEqual(evaluateAdmission({ ...admission, mode, usageVerified: false, estimatedLeaseMicros: null }), { allowed: true, reserveMicros: 0 });
  }
});

test('live admission denies unavailable modes, duplicate leases and unverified rates', () => {
  assert.deepEqual(evaluateAdmission({ ...admission, available: false }), { allowed: false, reason: 'unavailable' });
  assert.deepEqual(evaluateAdmission({ ...admission, activeLiveSession: true }), { allowed: false, reason: 'existing-session' });
  assert.deepEqual(evaluateAdmission({ ...admission, usageVerified: false }), { allowed: false, reason: 'usage-unverified' });
  for (const invalid of [null, NaN, Infinity, -1, 0.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.deepEqual(evaluateAdmission({ ...admission, estimatedLeaseMicros: invalid }), { allowed: false, reason: 'usage-unverified' });
    assert.deepEqual(evaluateAdmission({ ...admission, remainingBudgetMicros: invalid }), { allowed: false, reason: 'usage-unverified' });
  }
  assert.deepEqual(evaluateAdmission({ ...admission, estimatedLeaseMicros: 0 }), { allowed: false, reason: 'usage-unverified' });
});

test('live admission respects the available reservation to the micro-dollar', () => {
  for (const mode of ['voice', 'video'] as const) {
    assert.deepEqual(evaluateAdmission({ ...admission, mode, remainingBudgetMicros: 900_000 }), { allowed: true, reserveMicros: 900_000 });
    assert.deepEqual(evaluateAdmission({ ...admission, mode, remainingBudgetMicros: 899_999 }), { allowed: false, reason: 'budget' });
  }
});

const live = {
  nowMs: 100_000,
  lease: { startedAtMs: 10_000, lastMeaningfulActivityAtMs: 90_000, disconnectedAtMs: null as number | null },
  limits: { maxDurationMs: 900_000, idleMs: 60_000, disconnectGraceMs: 5_000 },
  ended: false, authorized: true, humanHandoff: false, providerFailed: false, budgetExhausted: false,
};

test('explicit stop, revocation, handoff, provider failure and budget exhaustion release AI', () => {
  assert.equal(evaluateLiveStop(live), null);
  assert.equal(evaluateLiveStop({ ...live, ended: true }), 'ended');
  assert.equal(evaluateLiveStop({ ...live, authorized: false }), 'revoked');
  assert.equal(evaluateLiveStop({ ...live, humanHandoff: true }), 'handoff');
  assert.equal(evaluateLiveStop({ ...live, providerFailed: true }), 'provider-failure');
  assert.equal(evaluateLiveStop({ ...live, budgetExhausted: true }), 'budget');
});

test('idle, disconnect grace and maximum duration have exact boundaries', () => {
  assert.equal(evaluateLiveStop({ ...live, nowMs: 149_999 }), null);
  assert.equal(evaluateLiveStop({ ...live, nowMs: 150_000 }), 'idle');
  assert.equal(evaluateLiveStop({ ...live, lease: { ...live.lease, disconnectedAtMs: 95_001 } }), null);
  assert.equal(evaluateLiveStop({ ...live, lease: { ...live.lease, disconnectedAtMs: 95_000 } }), 'disconnected');
  assert.equal(evaluateLiveStop({ ...live, nowMs: 910_000, lease: { ...live.lease, lastMeaningfulActivityAtMs: 909_999 } }), 'maximum-duration');
});

test('malformed lease clocks or limits fail closed', () => {
  assert.equal(evaluateLiveStop({ ...live, nowMs: NaN }), 'invalid-lease');
  assert.equal(evaluateLiveStop({ ...live, limits: { ...live.limits, idleMs: 0 } }), 'invalid-lease');
  assert.equal(evaluateLiveStop({ ...live, lease: { ...live.lease, lastMeaningfulActivityAtMs: 100_001 } }), 'invalid-lease');
  assert.equal(evaluateLiveStop({ ...live, lease: { ...live.lease, disconnectedAtMs: 100_001 } }), 'invalid-lease');
});
