// The confirmation screen's loop. After the client confirms payment with
// Stripe, the client knows only that Stripe accepted the attempt; whether the
// order is paid is the commerce backend's answer. This asks the backend to
// complete the cart (idempotent), then polls the order until it reaches a
// state the screen can show for good.
import { CommerceError, isCommerceError } from './errors.ts';
import type { CommerceProvider, OrderState, OrderStatus } from './types.ts';

/** Order states that end the poll. */
export const SETTLED_STATES: ReadonlySet<OrderState> = new Set(['paid', 'payment_failed', 'canceled', 'refunded', 'partially_refunded']);

/**
 * Whether a status ends the poll. Before the cart is an order, only
 * `requires_action` does (the client must act). A cart that answers
 * `payment_failed` keeps being polled: this runs after Stripe accepted the
 * attempt, and Medusa answers "authorization failed" both for a decline and
 * for a PaymentIntent still `processing`, which its payment webhook completes
 * later. The deadline then answers the last status with `timedOut`.
 */
function settled(status: OrderStatus): boolean {
  if (status.orderId === null) return status.state === 'requires_action';
  return SETTLED_STATES.has(status.state);
}

export interface PollOptions {
  /** First wait between checks. Default 1000 ms; it doubles up to {@link maxIntervalMs}. */
  readonly intervalMs?: number;
  /** Default 5000 ms. */
  readonly maxIntervalMs?: number;
  /** Give up after this long and answer the last status with `timedOut`. Default 60 000 ms. */
  readonly timeoutMs?: number;
  readonly signal?: AbortSignal;
  /** Called with every status the backend answers, settled or not. */
  readonly onUpdate?: (status: OrderStatus) => void;
  /** For tests. */
  readonly sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  readonly now?: () => number;
}

export interface PollResult {
  readonly status: OrderStatus;
  /** True when the order was still unsettled at the deadline; the screen says "we are still confirming". */
  readonly timedOut: boolean;
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/** Errors worth another try: the network, the backend, or a concurrent completion (409). */
const RETRY = new Set(['network', 'backend', 'conflict']);

/**
 * Completes `cartId` and waits for its order to settle. Never marks anything
 * paid itself: the answer is exactly what the backend last said.
 */
export async function pollOrderStatus(provider: CommerceProvider, cartId: string, options: PollOptions = {}): Promise<PollResult> {
  const sleep = options.sleep ?? defaultSleep;
  const now = options.now ?? Date.now;
  const deadline = now() + (options.timeoutMs ?? 60_000);
  const maxInterval = options.maxIntervalMs ?? 5_000;
  let interval = options.intervalMs ?? 1_000;
  let last: OrderStatus | undefined;

  for (;;) {
    options.signal?.throwIfAborted();
    try {
      last = last?.orderId ? await provider.getOrderStatus(last.orderId, cartId) : await provider.completeCheckout(cartId);
      options.onUpdate?.(last);
      if (settled(last)) return { status: last, timedOut: false };
    } catch (error) {
      if (!isCommerceError(error) || !RETRY.has(error.code)) throw error;
    }
    if (now() + interval > deadline) {
      if (last === undefined) throw new CommerceError('network', 'The commerce backend did not answer before the deadline.');
      return { status: last, timedOut: true };
    }
    await sleep(interval, options.signal);
    interval = Math.min(interval * 2, maxInterval);
  }
}
