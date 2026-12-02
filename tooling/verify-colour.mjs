// Colour gate (spec GATES): no hex colour literal outside packages/theme,
// where tokens.ts is the only source of colour values and theme.css,
// theme-native.css and role-maps.css are generated from it. Code that needs a
// colour value at runtime (Skia, Rive, canvas, native appearance APIs) imports
// it from @acme/theme. The contrast half of the gate is
// packages/theme/contrast.test.ts, which `pnpm test` runs.
//
// Modes are the same as tooling/verify-radius.mjs:
//   node tooling/verify-colour.mjs            ratchet against tooling/verification/colour-baseline.json
//   node tooling/verify-colour.mjs --strict   fails on any finding
//   node tooling/verify-colour.mjs --write-baseline
//   node tooling/verify-colour.mjs --self-test
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const BASELINE = join(root, 'tooling/verification/colour-baseline.json');
const args = process.argv.slice(2);
const filePattern = /^(apps|packages)\/.*\.(?:[cm]?[jt]sx?|css)$/;
const generated = /(?:^|\/)(?:node_modules|\.next|\.medusa|\.expo|dist|build|public|vendor|vendors)(?:\/|$)|(?:\.gen\.|\/importMap\.js$)/;
const tokenSource = /^packages\/theme\//;
// A `#` that starts a colour: not part of a word, a path, an entity (&#123;) or a URL fragment.
const hex = /(?<![\w&/#-])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;

export function findHex(source, path) {
  if (tokenSource.test(path)) return [];
  const findings = [];
  source.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(hex)) findings.push({ path, line: i + 1, match: m[0] });
  });
  return findings;
}

export function counts(findings) {
  const out = {};
  for (const f of findings) out[f.path] = (out[f.path] ?? 0) + 1;
  return out;
}
export function overBaseline(current, baseline) {
  return Object.entries(counts(current)).flatMap(([path, n]) => (n > (baseline[path] ?? 0) ? [{ path, count: n, allowed: baseline[path] ?? 0 }] : []));
}

if (args.includes('--self-test')) {
  const src = "const a = '#FFF'; const b = '#4A5A42'; const c = '#00000080';\nhref='#main' href='/a#b' '&#123;' id='x-#abc'";
  assert.deepEqual(findHex(src, 'packages/app/x.tsx').map((f) => f.match), ['#FFF', '#4A5A42', '#00000080']);
  assert.deepEqual(findHex(src, 'packages/theme/tokens.ts'), []);
  assert.deepEqual(findHex('a { color: #fff; }', 'apps/web/app/x.css').map((f) => f.match), ['#fff']);
  assert.equal(overBaseline([{ path: 'p' }], { p: 1 }).length, 0);
  assert.equal(overBaseline([{ path: 'p' }, { path: 'p' }], { p: 1 }).length, 1);
  console.log('Colour gate self-tests passed.');
  process.exit(0);
}

const paths = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 })
  .split('\0')
  .filter((p) => filePattern.test(p) && !generated.test(p));
const current = paths.flatMap((path) => findHex(readFileSync(join(root, path), 'utf8'), path));
console.log(`Colour gate: ${paths.length} files, ${current.length} hex literals outside packages/theme in ${new Set(current.map((f) => f.path)).size} files.`);
for (const f of current) console.log(`${f.path}:${f.line} ${f.match}`);

if (args.includes('--write-baseline')) {
  writeFileSync(BASELINE, JSON.stringify({ total: current.length, files: counts(current) }, null, 2) + '\n');
  console.log(`Baseline written: ${current.length} findings.`);
} else if (args.includes('--strict')) {
  if (current.length) process.exitCode = 1;
} else {
  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const over = overBaseline(current, baseline.files);
  if (over.length) {
    console.error('New hex literals over the baseline:', JSON.stringify(over, null, 2));
    process.exitCode = 1;
  } else {
    console.log(`No new hex literals: ${current.length} of ${baseline.total} baseline findings remain.`);
  }
}
