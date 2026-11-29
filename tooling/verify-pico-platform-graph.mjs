import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Checks which native bundles carry @expo-pico/core.
 *
 * @expo-pico/core is Android-only native code. Its JS re-exports Nitrogen's
 * lazy `PicoCore` getter from a module marked `__esModule`, and in __DEV__
 * Metro's React Refresh reads every export of such a module right after it
 * runs. On iOS no native PicoCore is registered, so that read throws
 * `HybridClass "expopico.picocore.PicoCore" is not registered` at startup.
 * iOS must therefore never load the package; Android (phone, Quest, PICO)
 * must keep loading it, with the immersive root registered at startup.
 *
 * Exports each platform with `expo export --no-bytecode` and searches the
 * bundle for the PicoCore hybrid class name. Pass platforms as arguments to
 * check a subset: `node tooling/verify-pico-platform-graph.mjs ios`. With
 * `--from <dir>` (one platform only) it reads an existing `--no-bytecode`
 * export instead of making one, as CI's bundle-size job does.
 */
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appDir = join(root, 'apps/mobile');
const PICO_CLASS = 'expopico.picocore.PicoCore';
const IMMERSIVE_ROOT = 'VRQuestScene';

const expectations = {
  ios: { pico: false },
  android: { pico: true },
};

const args = process.argv.slice(2);
const fromIndex = args.indexOf('--from');
const fromDir = fromIndex === -1 ? null : args[fromIndex + 1];
if (fromIndex !== -1) args.splice(fromIndex, 2);
const platforms = args.length > 0 ? args : Object.keys(expectations);
if (fromDir && platforms.length !== 1) {
  console.error('[verify-pico-graph] --from takes exactly one platform');
  process.exit(1);
}

function bundleText(dir) {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const full = join(d, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(js|hbc)$/.test(name)) out.push(readFileSync(full, 'utf8'));
    }
  };
  walk(dir);
  return out.join('\n');
}

const errors = [];
for (const platform of platforms) {
  const expect = expectations[platform];
  if (!expect) {
    errors.push(`unknown platform "${platform}"`);
    continue;
  }
  const outDir = fromDir ?? mkdtempSync(join(tmpdir(), `pico-graph-${platform}-`));
  try {
    if (!fromDir) {
      execFileSync(
        'npx',
        ['expo', 'export', '--platform', platform, '--no-bytecode', '--output-dir', outDir],
        { cwd: appDir, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, CI: '1' } },
      );
    }
    const text = bundleText(join(outDir, '_expo'));
    const hasPico = text.includes(PICO_CLASS);
    const hasImmersiveRoot = text.includes(IMMERSIVE_ROOT);
    console.log(`[verify-pico-graph] ${platform}: PicoCore ${hasPico ? 'present' : 'absent'}, ${IMMERSIVE_ROOT} ${hasImmersiveRoot ? 'present' : 'absent'}`);
    if (hasPico !== expect.pico) {
      errors.push(
        expect.pico
          ? `${platform}: the bundle no longer contains ${PICO_CLASS}; the PICO runtime would be missing.`
          : `${platform}: the bundle contains ${PICO_CLASS}; @expo-pico/core is in the ${platform} module graph.`,
      );
    }
    if (expect.pico && !hasImmersiveRoot) {
      errors.push(`${platform}: the bundle does not register "${IMMERSIVE_ROOT}"; PICO's immersive activity would start blank.`);
    }
  } finally {
    if (!fromDir) rmSync(outDir, { recursive: true, force: true });
  }
}

if (errors.length > 0) {
  console.error(`[verify-pico-graph] ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('[verify-pico-graph] OK');
