// Web and server runtime info. Next inlines NEXT_PUBLIC_* at build time
// (apps/web/next.config.ts copies APP_ENV and the build id into them).
import { resolveAppEnv } from './app-env.ts';
import type { RuntimeInfo } from './runtime.types.ts';

export type { RuntimeInfo, RuntimePlatform } from './runtime.types.ts';

const WEB_APP = 'atelier-web';

export function getRuntimeInfo(): RuntimeInfo {
  const isServer = typeof window === 'undefined';
  const appEnv = resolveAppEnv(
    [process.env.NEXT_PUBLIC_APP_ENV, isServer ? process.env.APP_ENV : undefined],
    process.env.NODE_ENV === 'production' ? 'production' : 'development',
  );
  const version = process.env.NEXT_PUBLIC_APP_VERSION || '0.0.0';
  const build = process.env.NEXT_PUBLIC_BUILD_ID || null;
  return {
    appEnv,
    platform: isServer ? 'server' : 'web',
    version,
    build,
    release: `${WEB_APP}@${version}${build ? `+${build}` : ''}`,
  };
}
