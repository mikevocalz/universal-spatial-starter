// The app environment alone, for code that needs nothing else from
// getRuntimeInfo() (RevenueCat's key policy). It reads the embedded app config
// only, so it does not pull expo-application into the bundle.
// apps/mobile/app.config.ts writes APP_ENV into `extra.appEnv`.
import Constants from 'expo-constants';
import { resolveAppEnv, type AppEnv } from './app-env.ts';

export function getAppEnv(): AppEnv {
  const extra = (Constants.expoConfig?.extra ?? {}) as { appEnv?: string };
  return resolveAppEnv([extra.appEnv, process.env.EXPO_PUBLIC_APP_ENV], __DEV__ ? 'development' : 'production');
}
