// Native runtime info from the embedded app config (expo-constants) and the
// native build number (expo-application). apps/mobile/app.config.ts writes
// APP_ENV into `extra.appEnv`.
import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { Platform } from 'react-native';
import { resolveAppEnv } from './app-env.ts';
import type { RuntimeInfo } from './runtime.types.ts';

export type { RuntimeInfo, RuntimePlatform } from './runtime.types.ts';

export function getRuntimeInfo(): RuntimeInfo {
  const extra = (Constants.expoConfig?.extra ?? {}) as { appEnv?: string };
  const appEnv = resolveAppEnv([extra.appEnv, process.env.EXPO_PUBLIC_APP_ENV], __DEV__ ? 'development' : 'production');
  const version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0';
  const build = Application.nativeBuildVersion ?? null;
  const bundleId = Application.applicationId ?? 'atelier-mobile';
  return {
    appEnv,
    platform: Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web',
    version,
    build,
    release: `${bundleId}@${version}${build ? `+${build}` : ''}`,
  };
}
