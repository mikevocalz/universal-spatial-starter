import type { PasskeyAuthenticator } from '@acme/auth';
import { Passkey } from 'react-native-passkey';

/**
 * The relying party id the server signs passkeys for: the web domain
 * (`EXPO_PUBLIC_PASSKEY_RP_ID`, for example `atelier.example`). The iOS
 * `webcredentials:` associated domain and Android's assetlinks.json both name
 * it (apps/mobile/app.config.ts). Unset, the platform sheet would refuse
 * every request, so the passkey row stays hidden on native.
 */
export const PASSKEY_RP_ID = process.env.EXPO_PUBLIC_PASSKEY_RP_ID ?? '';

export function nativePasskeyAvailable(): boolean {
  if (PASSKEY_RP_ID === '') return false;
  try {
    return Passkey.isSupported();
  } catch {
    return false;
  }
}

/** react-native-passkey's cancel errors (iOS `UserCancelled`, Android `UserCancelled`). */
function isCancel(error: unknown): boolean {
  const code = typeof error === 'object' && error !== null ? (error as { error?: unknown }).error : undefined;
  return code === 'UserCancelled';
}

async function guarded<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (isCancel(error)) throw Object.assign(new Error('Passkey sheet closed'), { code: 'CANCELLED' });
    const code = typeof error === 'object' && error !== null ? (error as { error?: unknown }).error : undefined;
    throw Object.assign(new Error('Passkey sheet failed'), { code: typeof code === 'string' ? `PASSKEY_${code}` : 'PASSKEY_FAILED' });
  }
}

/**
 * The platform sheet behind `@acme/auth`'s passkey calls. The server's
 * options JSON is what react-native-passkey takes, and its result is the
 * credential JSON Better Auth verifies.
 */
export const nativePasskeyAuthenticator: PasskeyAuthenticator = {
  get: (options) => guarded(async () => (await Passkey.get(options as unknown as Parameters<typeof Passkey.get>[0])) as unknown as Record<string, unknown>),
  create: (options) =>
    guarded(async () => (await Passkey.create(options as unknown as Parameters<typeof Passkey.create>[0])) as unknown as Record<string, unknown>),
};
