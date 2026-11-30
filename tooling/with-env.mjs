// Runs a command with the root env files for APP_ENV loaded first, so tools that
// only read .env files from their own folder (the Payload CLI in
// packages/payload) see the same values as the apps.
//
//   node tooling/with-env.mjs <command> [args...]
//   APP_ENV=staging pnpm db:migrate:status
import { spawn } from 'node:child_process';
import { loadEnv } from './env.mjs';

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error('Usage: node tooling/with-env.mjs <command> [args...]');
  process.exit(1);
}

loadEnv({ log: console.log });

const child = spawn(command, args, { env: process.env, stdio: 'inherit' });
child.on('error', (error) => {
  console.error(`Could not start ${command}: ${error.message}`);
  process.exit(1);
});
child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
