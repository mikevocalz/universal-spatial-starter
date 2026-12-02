// Radius gate (UI pass decision 2, spec GATES). Scans tracked source under
// apps/ and packages/ for corners that bypass the radius scale in
// packages/theme/tokens.ts:
//
//   rounded-none       a square corner on an ATELIER surface
//   rounded-arbitrary  `rounded-[…]`, a value off the scale
//   rounded-full       a circle outside Avatar, Switch, status dot and loader
//   inline-radius      a `borderRadius` style value outside packages/theme and packages/ui
//   css-radius         `border-radius` in CSS outside packages/theme and packages/ui
//   neon-import        an ATELIER route importing packages/ui/neon
//   token-ceiling      a radius token above 0.625rem other than `full`
//
// Modes:
//   node tooling/verify-radius.mjs            ratchet: fails when any file has
//                                             more findings of a rule than
//                                             tooling/verification/radius-baseline.json
//                                             allows (new debt), passes otherwise
//   node tooling/verify-radius.mjs --strict   fails on any finding
//   node tooling/verify-radius.mjs --write-baseline
//   node tooling/verify-radius.mjs --self-test
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const BASELINE = join(root, 'tooling/verification/radius-baseline.json');
const args = process.argv.slice(2);
const filePattern = /^(apps|packages)\/.*\.(?:[cm]?[jt]sx?|css)$/;
const generated = /(?:^|\/)(?:node_modules|\.next|\.medusa|\.expo|dist|build|public|vendor|vendors)(?:\/|$)|(?:\.gen\.|\/importMap\.js$)/;
// The four round-on-purpose shapes (decision 2). Status dots live inside other
// components, so a line can also opt in by naming its shape in a comment:
// `radius: status dot` or `radius: loader`.
const roundFiles = /^packages\/ui\/(?:Avatar[^/]*|Switch[^/]*|progress\/[^/]+|LoadingSkeleton[^/]*)$/;
const roundComment = /radius:\s*(?:status dot|loader|avatar|switch)/;
const kitOrTheme = /^packages\/(?:ui|theme)\//;
// ATELIER routes: the storefront, account, dashboard and their screens. Labs
// routes and the kit itself may keep the neon shapes (decision 1).
const atelierRoute = /^(?:apps\/web\/app\/\(shell\)\/(?!labs\/)|apps\/mobile\/app\/(?!.*\/labs\/)|apps\/admin-vite\/src\/|packages\/app\/(?!screens\/labs\/)|packages\/payload\/src\/admin\/)/;
const neonImport = /from\s+['"](?:@acme\/ui\/neon(?:\/[^'"]*)?|(?:\.\.?\/)+(?:ui\/)?neon(?:\/[^'"]*)?)['"]/;

export function findRadius(source, path) {
  const findings = [];
  const css = path.endsWith('.css');
  source.split('\n').forEach((line, i) => {
    const add = (rule, match) => findings.push({ path, line: i + 1, rule, match });
    if (!css) {
      for (const m of line.matchAll(/(?<![\w-])(?:[a-z0-9-]+:)*rounded(?:-[trbl]{1,2}|-[se]{1,2})?-none\b/g)) add('rounded-none', m[0]);
      for (const m of line.matchAll(/(?<![\w-])(?:[a-z0-9-]+:)*rounded(?:-[a-z]{1,2})?-\[[^\]]*\]/g)) add('rounded-arbitrary', m[0]);
      if (!roundFiles.test(path) && !roundComment.test(line)) {
        for (const m of line.matchAll(/(?<![\w-])(?:[a-z0-9-]+:)*rounded(?:-[trbl]{1,2}|-[se]{1,2})?-full\b/g)) add('rounded-full', m[0]);
      }
      if (!kitOrTheme.test(path)) {
        for (const m of line.matchAll(/\b(?:border(?:Top|Bottom)?(?:Left|Right|Start|End)?Radius)\s*:/g)) add('inline-radius', m[0]);
      }
      if (atelierRoute.test(path) && neonImport.test(line)) add('neon-import', line.trim());
    } else if (!kitOrTheme.test(path)) {
      for (const m of line.matchAll(/\bborder(?:-(?:top|bottom|start|end)(?:-(?:left|right|start|end))?)?-radius\s*:/g)) add('css-radius', m[0]);
    }
  });
  return findings;
}

/** Radius tokens above the ceiling, read from the token module itself. */
async function tokenFindings() {
  const { radius, radiusRoles, RADIUS_CEILING_REM } = await import('../packages/theme/tokens.ts');
  return Object.entries({ ...radius, ...radiusRoles })
    .filter(([name, value]) => name !== 'full' && !(value.endsWith('rem') && Number.parseFloat(value) <= RADIUS_CEILING_REM))
    .map(([name, value]) => ({ path: 'packages/theme/tokens.ts', line: 0, rule: 'token-ceiling', match: `${name}: ${value}` }));
}

const key = (f) => `${f.path}|${f.rule}`;
export function counts(findings) {
  const out = {};
  for (const f of findings) out[key(f)] = (out[key(f)] ?? 0) + 1;
  return out;
}
export function overBaseline(current, baseline) {
  return Object.entries(counts(current)).flatMap(([k, n]) => (n > (baseline[k] ?? 0) ? [{ key: k, count: n, allowed: baseline[k] ?? 0 }] : []));
}

if (args.includes('--self-test')) {
  const tsx = [
    "<View className='rounded-none md:rounded-none' />",
    "<View className='rounded-[4px] rounded-t-[2px]' />",
    "<View className='rounded-full' />",
    "<View className='size-2 rounded-full' /> {/* radius: status dot */}",
    'const s = { borderRadius: 4, borderTopLeftRadius: 2 };',
    "import { CornerCutFrame } from '@acme/ui/neon';",
    "<View className='rounded-md rounded-lg rounded-control' />",
  ].join('\n');
  const rules = (path) => findRadius(tsx, path).map((f) => f.rule);
  assert.deepEqual(rules('packages/app/screens/Fixture.tsx'), ['rounded-none', 'rounded-none', 'rounded-arbitrary', 'rounded-arbitrary', 'rounded-full', 'inline-radius', 'inline-radius', 'neon-import']);
  assert.deepEqual(rules('packages/ui/Avatar.tsx'), ['rounded-none', 'rounded-none', 'rounded-arbitrary', 'rounded-arbitrary']);
  assert.deepEqual(rules('packages/app/screens/labs/directions/Fixture.tsx'), ['rounded-none', 'rounded-none', 'rounded-arbitrary', 'rounded-arbitrary', 'rounded-full', 'inline-radius', 'inline-radius']);
  assert.deepEqual(findRadius('a { border-radius: 4px; border-top-left-radius: 2px }', 'apps/web/app/x.css').map((f) => f.rule), ['css-radius', 'css-radius']);
  assert.deepEqual(findRadius('a { border-radius: 4px }', 'packages/theme/theme.css'), []);
  const a = [{ path: 'p', rule: 'r' }, { path: 'p', rule: 'r' }];
  assert.equal(overBaseline(a, { 'p|r': 2 }).length, 0);
  assert.equal(overBaseline(a, { 'p|r': 1 }).length, 1);
  assert.equal(overBaseline(a, {}).length, 1);
  console.log('Radius gate self-tests passed.');
  process.exit(0);
}

const paths = execFileSync('git', ['-C', root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 })
  .split('\0')
  .filter((p) => filePattern.test(p) && !generated.test(p));
const current = [...(await tokenFindings())];
for (const path of paths) current.push(...findRadius(readFileSync(join(root, path), 'utf8'), path));

const byRule = Object.entries(counts(current.map((f) => ({ ...f, path: '*' })))).map(([k, n]) => `${k.split('|')[1]} ${n}`);
console.log(`Radius gate: ${paths.length} files, ${current.length} findings in ${new Set(current.map((f) => f.path)).size} files (${byRule.join(', ') || 'none'}).`);
for (const f of current) console.log(`${f.path}:${f.line} ${f.rule} ${f.match}`);

if (args.includes('--write-baseline')) {
  writeFileSync(BASELINE, JSON.stringify({ total: current.length, files: counts(current) }, null, 2) + '\n');
  console.log(`Baseline written: ${current.length} findings.`);
} else if (args.includes('--strict')) {
  if (current.length) process.exitCode = 1;
} else {
  const baseline = JSON.parse(readFileSync(BASELINE, 'utf8'));
  const over = overBaseline(current, baseline.files);
  if (over.length) {
    console.error('New radius debt over the baseline:', JSON.stringify(over, null, 2));
    process.exitCode = 1;
  } else {
    console.log(`No new radius debt: ${current.length} of ${baseline.total} baseline findings remain.`);
  }
}
