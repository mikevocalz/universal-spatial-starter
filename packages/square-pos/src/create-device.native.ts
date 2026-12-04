// `@acme/square-pos/device` on iOS and Android (package.json exports, react-native condition).
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import { createNativeDevice, type SquareMobilePaymentsNative } from './native-device.ts';
import type { CardForm, DeviceSide } from './types.ts';

export function createDevice(): DeviceSide {
  // Null in Expo Go and on builds without apps/mobile/modules/square-mobile-payments; every method then reports native_module_missing.
  const native = requireOptionalNativeModule<SquareMobilePaymentsNative>('SquareMobilePayments');
  return createNativeDevice(Platform.OS === 'ios' ? 'ios' : 'android', native);
}

/** The Web Payments SDK card form exists only in a browser. */
export function mountSquareCardForm(): Promise<CardForm> {
  return Promise.reject(Object.assign(new Error('web_only'), { reason: 'web_only' }));
}
