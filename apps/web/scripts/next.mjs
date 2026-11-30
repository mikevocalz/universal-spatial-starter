import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from '../../../tooling/env.mjs';

const appDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const command = process.argv[2];
const require = createRequire(import.meta.url);

if (!command) {
  throw new Error('Expected a Next.js command (dev, build, or start).');
}

// Root .env files for APP_ENV (development, staging or production). See
// tooling/env.mjs and docs/ENVIRONMENT.md.
loadEnv({ log: console.log });

const child = spawn(
  process.execPath,
  [require.resolve('next/dist/bin/next'), command, ...process.argv.slice(3)],
  {
    cwd: appDir,
    env: process.env,
    stdio: 'inherit',
  },
);

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 1);
});
