import { unsupported } from './capabilities.ts';
import type { Capability, DeviceOutcome, DeviceSide } from './types.ts';

// The DeviceSide for iOS and Android, over the local Expo module
// apps/mobile/modules/square-mobile-payments (Square Mobile Payments SDK:
// iOS 2.6.0, Android 2.7.0). The module is passed in, so this file has no
// React Native import and runs under node --test.

/** The native module's surface, as SquareMobilePaymentsModule.swift and .kt define it. */
export type NativeCapabilities = {
  sdkInitialized: boolean;
  sdkVersion?: string | null;
  environment?: string | null;
  authorized: boolean;
  readerStatus: string;
  readerReason?: string | null;
  tapToPayStatus: string;
  tapToPayReason?: string | null;
};

export type NativeOutcome = { kind: string; paymentId?: string | null; localId?: string | null; code?: string | null; message?: string | null };

export interface SquareMobilePaymentsNative {
  getCapabilities(): Promise<NativeCapabilities>;
  authorize(accessToken: string, locationId: string): Promise<void>;
  deauthorize(): Promise<void>;
  startPayment(request: { amount: number; currency: string; paymentAttemptId: string; referenceId: string; orderId: string; note?: string; method: string }): Promise<NativeOutcome>;
  presentReaderSettings(): Promise<void>;
  linkAppleAccount(): Promise<void>;
}

const toCapability = (status: string, reason: string | null | undefined): Capability =>
  status === 'available' ? { status: 'available' } : unsupported(reason ?? 'platform_not_supported');

/** Reads the SDK's report into one value per method. Anything the module did not say is available is unsupported. */
export function readNativeCapabilities(native: NativeCapabilities): Record<'reader' | 'tap_to_pay' | 'web_card', Capability> {
  return {
    reader: toCapability(native.readerStatus, native.readerReason),
    tap_to_pay: toCapability(native.tapToPayStatus, native.tapToPayReason),
    web_card: unsupported('web_only'),
  };
}

/** Normalizes the module's outcome. An outcome without the field its kind needs is a failure, never a success. */
export function readNativeOutcome(outcome: NativeOutcome): DeviceOutcome {
  if (outcome.kind === 'completed' && outcome.paymentId) return { kind: 'completed', paymentId: outcome.paymentId };
  if (outcome.kind === 'offline' && outcome.localId) return { kind: 'offline', localId: outcome.localId };
  if (outcome.kind === 'canceled') return { kind: 'canceled' };
  const code = outcome.code ?? (outcome.kind === 'completed' ? 'missing_payment_id' : 'sdk_failed');
  return { kind: 'failed', code, message: outcome.message ?? '' };
}

export function createNativeDevice(platform: 'ios' | 'android', native: SquareMobilePaymentsNative | null): DeviceSide {
  const missing = { reader: unsupported('native_module_missing'), tap_to_pay: unsupported('native_module_missing'), web_card: unsupported('web_only') };
  return {
    platform,
    async capabilities() {
      if (!native) return missing;
      return readNativeCapabilities(await native.getCapabilities());
    },
    async authorize(credential) {
      if (!native) throw Object.assign(new Error('native_module_missing'), { reason: 'native_module_missing' });
      await native.authorize(credential.accessToken, credential.locationId);
    },
    async deauthorize() {
      if (native) await native.deauthorize();
    },
    async collectCard(input) {
      if (!native) return { kind: 'failed', code: 'native_module_missing', message: '' };
      const outcome = await native.startPayment({
        amount: input.amount.amount,
        currency: input.amount.currency,
        paymentAttemptId: input.paymentAttemptId,
        referenceId: input.referenceId,
        orderId: input.orderId,
        note: input.note,
        method: input.method,
      });
      return readNativeOutcome(outcome);
    },
  };
}
