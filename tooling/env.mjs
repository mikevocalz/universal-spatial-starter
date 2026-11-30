// Loads the workspace-root env files for one app environment.
//
//   APP_ENV=development (default) | staging | production
//
// Files are read from the repository root, first match wins, and a variable
// that is already set in the shell or by the host (Vercel, EAS, CI) is never
// replaced:
//
//   1. .env.<APP_ENV>.local   your real values for that environment (gitignored)
//   2. .env.<APP_ENV>         shared, non-secret values for that environment (gitignored)
//   3. .env.local             development only: your everyday local values
//   4. .env                   values shared by every environment (gitignored)
//
// When APP_ENV is unset it is inferred from the host: Vercel Production and the
// EAS `production` profile are `production`, Vercel Preview and the EAS
// `preview` profile are `staging`, and everything else is `development`.
// Values are read literally: no `$VAR` expansion.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

export const APP_ENVS = Object.freeze(['development', 'staging', 'production']);
export const workspaceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export function resolveAppEnv(env = process.env) {
  const explicit = env.APP_ENV?.trim();
  if (explicit) {
    if (!APP_ENVS.includes(explicit)) {
      throw new Error(`APP_ENV must be one of ${APP_ENVS.join(', ')} (got "${explicit}").`);
    }
    return explicit;
  }
  if (env.VERCEL_ENV === 'production' || env.EAS_BUILD_PROFILE === 'production') return 'production';
  if (env.VERCEL_ENV === 'preview' || env.EAS_BUILD_PROFILE === 'preview') return 'staging';
  return 'development';
}

export function envFilesFor(appEnv) {
  return [
    `.env.${appEnv}.local`,
    `.env.${appEnv}`,
    ...(appEnv === 'development' ? ['.env.local'] : []),
    '.env',
  ];
}

export function loadEnv({ root = workspaceRoot, env = process.env, log } = {}) {
  const appEnv = resolveAppEnv(env);
  const loaded = [];
  for (const name of envFilesFor(appEnv)) {
    const file = join(root, name);
    if (!existsSync(file)) continue;
    const values = parseEnv(readFileSync(file, 'utf8'));
    for (const [key, value] of Object.entries(values)) {
      if (env[key] === undefined) env[key] = value;
    }
    loaded.push(name);
  }
  env.APP_ENV = appEnv;
  if (log && loaded.length > 0) log(`- Environments (${appEnv}): ${loaded.join(', ')}`);
  return { appEnv, loaded };
}
