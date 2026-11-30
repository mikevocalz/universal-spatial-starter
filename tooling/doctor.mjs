// pnpm doctor: checks the machine and the checkout before you install or run.
// Read-only. Exits 1 if a required check fails.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { envFilesFor, resolveAppEnv, workspaceRoot } from './env.mjs';

const pkg = JSON.parse(readFileSync(join(workspaceRoot, 'package.json'), 'utf8'));
const wantNode = readFileSync(join(workspaceRoot, '.nvmrc'), 'utf8').trim().replace(/^v/, '');
const wantPnpm = pkg.packageManager.split('@')[1];
const results = [];

const check = (label, ok, detail, { required = true } = {}) =>
  results.push({ label, ok, detail, required });

const cmd = (bin, args) => {
  try {
    return execFileSync(bin, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
};

const nodeVersion = process.versions.node;
const [major, minor, patch] = nodeVersion.split('.').map(Number);
const [wMajor, wMinor, wPatch] = wantNode.split('.').map(Number);
const nodeOk =
  major === wMajor && (minor > wMinor || (minor === wMinor && patch >= wPatch));
check('Node', nodeOk, nodeOk ? `v${nodeVersion}` : `v${nodeVersion}; need ^${wantNode} (run \`nvm use\`)`);

const pnpmVersion = cmd('pnpm', ['--version']);
check(
  'pnpm',
  pnpmVersion === wantPnpm,
  pnpmVersion ? (pnpmVersion === wantPnpm ? pnpmVersion : `${pnpmVersion}; need ${wantPnpm} (run \`corepack enable\`)`) : `not found; run \`corepack enable\``,
);

const installed = existsSync(join(workspaceRoot, 'node_modules', '.modules.yaml'));
check('Dependencies', installed, installed ? 'installed' : 'not installed; run `pnpm install`');

// pnpm 12 installs with the isolated linker (pnpm-workspace.yaml has no
// nodeLinker, and .npmrc no longer sets it), so the fork sits in the app that
// depends on it; a hoisted install puts it at the root.
const viro = [join(workspaceRoot, 'apps', 'mobile'), workspaceRoot]
  .map((dir) => join(dir, 'node_modules', '@reactvision', 'react-viro', 'package.json'))
  .find((file) => existsSync(file));
if (installed) {
  const version = viro ? JSON.parse(readFileSync(viro, 'utf8')).version : null;
  check('Viro fork', Boolean(version?.includes('moyo')), version ?? 'missing; run `pnpm install`');
}

const appEnv = (() => {
  try {
    return resolveAppEnv();
  } catch (error) {
    check('APP_ENV', false, error.message);
    return null;
  }
})();
if (appEnv) {
  const present = envFilesFor(appEnv).filter((file) => existsSync(join(workspaceRoot, file)));
  check(
    `Env files (${appEnv})`,
    true,
    present.length ? present.join(', ') : 'none (optional; `pnpm env:init` makes .env.local)',
  );
}

const platform = process.platform;
check('Xcode (iOS builds)', platform === 'darwin' && Boolean(cmd('xcodebuild', ['-version'])), platform === 'darwin' ? (cmd('xcodebuild', ['-version'])?.split('\n')[0] ?? 'not found') : 'macOS only', { required: false });
check('Android SDK', Boolean(process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT), process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || 'ANDROID_HOME not set', { required: false });
check('adb (headsets)', Boolean(cmd('adb', ['version'])), cmd('adb', ['version'])?.split('\n')[0] ?? 'not on PATH', { required: false });

for (const { label, ok, detail, required } of results) {
  const mark = ok ? 'ok  ' : required ? 'FAIL' : 'skip';
  console.log(`${mark}  ${label.padEnd(26)} ${detail}`);
}

const failed = results.filter((r) => r.required && !r.ok);
if (failed.length) {
  console.log(`\n${failed.length} required check${failed.length === 1 ? '' : 's'} failed. See docs/TROUBLESHOOTING.md.`);
  process.exit(1);
}
console.log('\nReady. Next: `pnpm dev:web` or `pnpm ios`.');
