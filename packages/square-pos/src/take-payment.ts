import type { SquarePosCheckout, SquarePosTender } from '@acme/commerce/square-pos';

import { combineCapabilities } from './capabilities.ts';
import { reasonMessage } from './reasons.ts';
import type { CapabilityReport, DeviceSide, PaymentMethod, PosClient, TakePaymentRequest, TakePaymentResult } from './types.ts';

export type SquarePosOptions = {
  client: PosClient;
  device: DeviceSide;
  /** How often an awaiting Terminal checkout is verified. Default 2 s. */
  pollIntervalMs?: number;
  /** How long takePayment waits for a Terminal checkout before returning `pending`. Default 6 min (Square's default deadline is 5). */
  terminalWaitMs?: number;
  /** Injected for tests. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
  now?: () => number;
  /** Runs `run` after `ms`; returns a cancel. Injected for tests. Default setTimeout. */
  schedule?: (ms: number, run: () => void) => () => void;
};

/** What opening the register did to the Mobile Payments SDK on this device. */
export type DeviceSignIn = { status: 'signed_in'; squareLocationId: string; expiresAt: string } | { status: 'unsupported'; reason: string; message: string };

export interface SquarePos {
  capabilities(squareLocationId: string): Promise<CapabilityReport>;
  takePayment(request: TakePaymentRequest): Promise<TakePaymentResult>;
  /**
   * Call once the register is open at the location: asks the server for the
   * device credential and signs the Mobile Payments SDK in with it. The token
   * is handed to the SDK and kept nowhere else. Terminal and card-form
   * payments do not need this.
   */
  openRegister(squareLocationId: string): Promise<DeviceSignIn>;
  /** Signs the SDK out. Call when the register closes. */
  closeRegister(): Promise<void>;
  /** Signs the SDK out. Call when the staff member signs out. */
  signOut(): Promise<void>;
}

const defaultSleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal?.aborted) return resolve();
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });

const errorReason = (error: unknown): string =>
  error && typeof error === 'object' && 'reason' in error && typeof error.reason === 'string' ? error.reason : 'request_failed';

/** Maps the server's checkout to the result. Only a checkout the server settled (`paid`, `completed` or later) is `paid`. */
export function resultFromCheckout(checkout: SquarePosCheckout, method: PaymentMethod): TakePaymentResult {
  switch (checkout.status) {
    case 'paid':
    case 'completed':
    case 'partially_refunded':
    case 'refunded':
      return { status: 'paid', method, checkout };
    case 'canceled': {
      const reason = checkout.failure_code ?? 'canceled_by_staff';
      return { status: 'canceled', method, checkout, reason, message: reasonMessage(reason) };
    }
    case 'failed': {
      const reason = checkout.failure_code ?? 'payment_failed';
      return { status: 'declined', method, checkout, reason, message: reasonMessage(reason) };
    }
    default: {
      const reason = checkout.failure_code ?? 'still_in_progress';
      return { status: 'pending', method, checkout, reason, message: reasonMessage(reason) };
    }
  }
}

export function createSquarePos(options: SquarePosOptions): SquarePos {
  const { client, device } = options;
  const sleep = options.sleep ?? defaultSleep;
  const now = options.now ?? Date.now;
  const pollIntervalMs = options.pollIntervalMs ?? 2_000;
  const terminalWaitMs = options.terminalWaitMs ?? 6 * 60_000;
  const schedule =
    options.schedule ??
    ((ms: number, run: () => void) => {
      const timer = setTimeout(run, ms);
      return () => clearTimeout(timer);
    });

  // The SDK's sign-in: which location and until when. The token itself is not kept.
  let signedIn: { squareLocationId: string; expiresAt: number; cancelExpiry: () => void } | null = null;

  async function signOutDevice() {
    signedIn?.cancelExpiry();
    signedIn = null;
    await device.deauthorize();
  }

  async function openRegister(squareLocationId: string): Promise<DeviceSignIn> {
    // Drop any earlier sign-in first, including one the SDK kept from a previous run.
    await signOutDevice();
    const credential = await client.issueMobileCredential(squareLocationId);
    if (credential.status !== 'issued') return credential;
    const expiresAt = Date.parse(credential.expiresAt);
    await device.authorize({ accessToken: credential.accessToken, locationId: credential.locationId });
    const cancelExpiry = schedule(Math.max(0, expiresAt - now()), () => {
      void signOutDevice();
    });
    signedIn = { squareLocationId, expiresAt, cancelExpiry };
    return { status: 'signed_in', squareLocationId, expiresAt: credential.expiresAt };
  }

  async function capabilities(squareLocationId: string): Promise<CapabilityReport> {
    const [server, local] = await Promise.all([client.capabilities(squareLocationId), device.capabilities()]);
    return combineCapabilities(server, local);
  }

  const checkoutFor = (request: TakePaymentRequest, tender: SquarePosTender) =>
    client.createCheckout({
      cart_id: request.cartId,
      square_location_id: request.squareLocationId,
      tenders: [tender],
      idempotency_key: request.idempotencyKey,
      ...(request.registerId ? { register_id: request.registerId } : {}),
      ...(request.note ? { note: request.note } : {}),
    });

  async function terminal(request: TakePaymentRequest): Promise<TakePaymentResult> {
    if (!request.deviceId) return { status: 'error', method: 'terminal', checkout: null, reason: 'device_required', message: reasonMessage('device_required') };
    let checkout = await checkoutFor(request, { type: 'terminal', device_id: request.deviceId });
    const deadline = now() + terminalWaitMs;
    while (checkout.status === 'awaiting_payment' && now() < deadline) {
      if (request.signal?.aborted) {
        // Square decides whether the checkout can still be canceled; the server reports what it said.
        checkout = await client.cancelCheckout(checkout.id);
        break;
      }
      await sleep(pollIntervalMs, request.signal);
      if (request.signal?.aborted) continue;
      // verify re-reads the Terminal checkout and settles it only after GetPayment.
      checkout = await client.verifyCheckout(checkout.id);
    }
    return resultFromCheckout(checkout, 'terminal');
  }

  async function mobile(request: TakePaymentRequest, method: 'reader' | 'tap_to_pay'): Promise<TakePaymentResult> {
    if (!signedIn || signedIn.squareLocationId !== request.squareLocationId) {
      return { status: 'unsupported', method, reason: 'register_closed', message: reasonMessage('register_closed') };
    }
    if (signedIn.expiresAt <= now()) {
      await signOutDevice();
      return { status: 'unsupported', method, reason: 'device_credential_expired', message: reasonMessage('device_credential_expired') };
    }
    const checkout = await checkoutFor(request, { type: 'mobile_payments_sdk' });
    if (checkout.status !== 'awaiting_payment' || !checkout.square_order_id) return resultFromCheckout(checkout, method);
    const outcome = await device.collectCard({
      amount: checkout.total,
      paymentAttemptId: request.idempotencyKey,
      referenceId: checkout.id,
      orderId: checkout.square_order_id,
      note: request.note,
      method,
    });
    switch (outcome.kind) {
      case 'completed':
        return resultFromCheckout(await client.verifyCheckout(checkout.id, outcome.paymentId), method);
      case 'offline':
        return { status: 'pending', method, checkout, reason: 'offline_payment_not_uploaded', message: reasonMessage('offline_payment_not_uploaded') };
      case 'canceled':
        return { status: 'canceled', method, checkout: await client.cancelCheckout(checkout.id), reason: 'sdk_canceled', message: reasonMessage('sdk_canceled') };
      default:
        return {
          status: 'declined',
          method,
          checkout: await client.cancelCheckout(checkout.id),
          reason: outcome.code,
          message: outcome.message || reasonMessage(outcome.code),
        };
    }
  }

  async function webCard(request: TakePaymentRequest): Promise<TakePaymentResult> {
    if (!request.cardForm) return { status: 'error', method: 'web_card', checkout: null, reason: 'card_form_required', message: reasonMessage('card_form_required') };
    // Tokenize first: a card that cannot be read never opens a checkout.
    const token = await request.cardForm.tokenize();
    if (token.status !== 'ok') return { status: 'declined', method: 'web_card', checkout: null, reason: 'tokenize_failed', message: token.message || reasonMessage('tokenize_failed') };
    return resultFromCheckout(await checkoutFor(request, { type: 'card', source_id: token.token }), 'web_card');
  }

  async function takePayment(request: TakePaymentRequest): Promise<TakePaymentResult> {
    const method = request.method;
    try {
      const report = await capabilities(request.squareLocationId);
      const capability = report.methods[method];
      if (capability.status === 'unsupported') return { status: 'unsupported', method, reason: capability.reason, message: capability.message };
      if (method === 'terminal') return await terminal(request);
      if (method === 'web_card') return await webCard(request);
      return await mobile(request, method);
    } catch (error) {
      const reason = errorReason(error);
      const status = reason === 'payment_declined' ? 'declined' : 'error';
      return { status, method, checkout: null, reason, message: reasonMessage(reason) };
    }
  }

  return { capabilities, takePayment, openRegister, closeRegister: signOutDevice, signOut: signOutDevice };
}
