import { unsupported } from './capabilities.ts';
import type { DeviceSide } from './types.ts';

/** The DeviceSide in a browser: card not present through the Web Payments SDK only. */
export function createWebDevice(): DeviceSide {
  const notHere = () => Promise.reject(Object.assign(new Error('not_on_web'), { reason: 'not_on_web' }));
  return {
    platform: 'web',
    async capabilities() {
      const hasDom = typeof document !== 'undefined';
      return {
        reader: unsupported('not_on_web'),
        tap_to_pay: unsupported('not_on_web'),
        web_card: hasDom ? { status: 'available' } : unsupported('platform_not_supported'),
      };
    },
    authorize: notHere,
    deauthorize: () => Promise.resolve(),
    collectCard: notHere,
  };
}
