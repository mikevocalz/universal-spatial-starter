/** Pure policy for live-session admission and teardown. Inputs must be read
 * server-side under the durable session/budget transaction. This module does
 * not reserve money, authenticate a request or call a provider by itself.
 */
export type ConciergeMode = 'text' | 'voice' | 'video' | 'human';
export type Admission =
  | { allowed: true; reserveMicros: number }
  | { allowed: false; reason: 'sign-in' | 'unavailable' | 'existing-session' | 'usage-unverified' | 'budget' };

interface AdmissionInput {
  authenticated: boolean;
  mode: ConciergeMode;
  available: boolean;
  activeLiveSession: boolean;
  usageVerified: boolean;
  /** Non-negative integer micro-USD; null when the account balance is unknown. */
  remainingBudgetMicros: number | null;
  /** Conservative upper bound for this lease, including all live providers. */
  estimatedLeaseMicros: number | null;
}

function validMoney(value: number | null): value is number {
  return value !== null && Number.isSafeInteger(value) && value >= 0;
}

export function evaluateAdmission(input: AdmissionInput): Admission {
  if (!input.authenticated) return { allowed: false, reason: 'sign-in' };
  if (!input.available) return { allowed: false, reason: 'unavailable' };
  // Non-live modes use their own existing text/human limits. They never
  // reserve live avatar or Gemini Live spend through this policy.
  if (input.mode === 'text' || input.mode === 'human') return { allowed: true, reserveMicros: 0 };
  if (input.activeLiveSession) return { allowed: false, reason: 'existing-session' };
  if (!input.usageVerified || !validMoney(input.remainingBudgetMicros) ||
      !validMoney(input.estimatedLeaseMicros) || input.estimatedLeaseMicros === 0) {
    return { allowed: false, reason: 'usage-unverified' };
  }
  if (input.estimatedLeaseMicros > input.remainingBudgetMicros) return { allowed: false, reason: 'budget' };
  return { allowed: true, reserveMicros: input.estimatedLeaseMicros };
}

export type StopReason = 'ended' | 'revoked' | 'handoff' | 'provider-failure' | 'budget' |
  'invalid-lease' | 'maximum-duration' | 'disconnected' | 'idle';

interface LiveLease {
  startedAtMs: number;
  lastMeaningfulActivityAtMs: number;
  disconnectedAtMs: number | null;
}

interface LiveLimits {
  maxDurationMs: number;
  idleMs: number;
  disconnectGraceMs: number;
}

interface StopInput {
  nowMs: number;
  lease: LiveLease;
  limits: LiveLimits;
  ended: boolean;
  authorized: boolean;
  humanHandoff: boolean;
  providerFailed: boolean;
  budgetExhausted: boolean;
}

/** Returns the reason to stop paid AI resources, not to end a human call.
 * Only real conversational activity should update lastMeaningfulActivityAtMs;
 * neither transport heartbeats nor browsing count as activity.
 */
export function evaluateLiveStop(input: StopInput): StopReason | null {
  if (input.ended) return 'ended';
  if (!input.authorized) return 'revoked';
  if (input.humanHandoff) return 'handoff';
  if (input.providerFailed) return 'provider-failure';
  if (input.budgetExhausted) return 'budget';
  const { nowMs, lease, limits } = input;
  const { startedAtMs, lastMeaningfulActivityAtMs, disconnectedAtMs } = lease;
  const values = [nowMs, startedAtMs, lastMeaningfulActivityAtMs, limits.maxDurationMs,
    limits.idleMs, limits.disconnectGraceMs, ...(disconnectedAtMs === null ? [] : [disconnectedAtMs])];
  if (values.some((value) => !Number.isSafeInteger(value) || value < 0) ||
      limits.maxDurationMs === 0 || limits.idleMs === 0 ||
      startedAtMs > nowMs || lastMeaningfulActivityAtMs < startedAtMs ||
      lastMeaningfulActivityAtMs > nowMs ||
      (disconnectedAtMs !== null && (disconnectedAtMs < startedAtMs || disconnectedAtMs > nowMs))) {
    return 'invalid-lease';
  }
  if (nowMs - startedAtMs >= limits.maxDurationMs) return 'maximum-duration';
  if (disconnectedAtMs !== null && nowMs - disconnectedAtMs >= limits.disconnectGraceMs) return 'disconnected';
  if (nowMs - lastMeaningfulActivityAtMs >= limits.idleMs) return 'idle';
  return null;
}
