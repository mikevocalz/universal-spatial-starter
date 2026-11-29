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
 * The options must name the relying party this app is associated with and
 * carry a challenge. The OS enforces the associated domain too; this check
 * refuses a mismatched or malformed reply before any sheet opens.
 */
function checkedOptions(options: Record<string, unknown>, kind: 'get' | 'create'): Record<string, unknown> {
  const rpId = kind === 'get' ? options.rpId : (options.rp as { id?: unknown } | undefined)?.id;
  if (rpId !== PASSKEY_RP_ID || typeof options.challenge !== 'string' || options.challenge === '') {
    throw Object.assign(new Error('Passkey options do not match this app'), { code: 'PASSKEY_BAD_OPTIONS' });
  }
  return options;
}

/**
 * The platform sheet behind `@acme/auth`'s passkey calls. The server's
 * options JSON is what react-native-passkey takes, and its result is the
 * credential JSON Better Auth verifies.
 */
export const nativePasskeyAuthenticator: PasskeyAuthenticator = {
  get: async (options) => {
    const checked = checkedOptions(options, 'get');
    return guarded(async () => (await Passkey.get(checked as unknown as Parameters<typeof Passkey.get>[0])) as unknown as Record<string, unknown>);
  },
  create: async (options) => {
    const checked = checkedOptions(options, 'create');
    return guarded(async () => (await Passkey.create(checked as unknown as Parameters<typeof Passkey.create>[0])) as unknown as Record<string, unknown>);
  },
};
