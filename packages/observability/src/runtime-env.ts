// The app environment alone on the web and the server; see runtime-env.native.ts.
// Next inlines NEXT_PUBLIC_* at build time.
import { resolveAppEnv, type AppEnv } from './app-env.ts';

export function getAppEnv(): AppEnv {
  const isServer = typeof window === 'undefined';
  return resolveAppEnv(
    [process.env.NEXT_PUBLIC_APP_ENV, isServer ? process.env.APP_ENV : undefined],
    process.env.NODE_ENV === 'production' ? 'production' : 'development',
  );
}
