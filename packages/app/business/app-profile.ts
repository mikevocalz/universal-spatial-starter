import Constants from 'expo-constants';
import { resolveBusinessProfile, type BusinessProfile, type BusinessSettings } from './capabilities.ts';

/**
 * The business this native build serves. `apps/mobile/app.config.ts` copies
 * the same `BUSINESS_*` settings the server reads into `extra.business` at
 * build time, so the app and its Payload deployment resolve one profile. An
 * invalid setting throws here, on the first import, as it does on the server.
 */
export const APP_BUSINESS: BusinessProfile = resolveBusinessProfile(
  (Constants.expoConfig?.extra as { business?: BusinessSettings } | undefined)?.business ?? {},
);
