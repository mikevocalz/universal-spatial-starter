// Radius gate (UI pass decision 2, spec GATES). Scans tracked source under
// apps/ and packages/ (JS/TS, CSS, MDX, SVG) for corners that bypass the
// radius scale in packages/theme/tokens.ts:
//
//   rounded-none       a square corner on an ATELIER surface
//   rounded-arbitrary  `rounded-[…]` or Tailwind v4 `rounded-(--var)`: a value off the scale
//   rounded-full       a circle outside the round-on-purpose components
//                      (Avatar, Switch, StatusDot, the loaders)
//   inline-radius      a borderRadius style key outside packages/theme and
//                      packages/ui: plain, quoted, computed or assigned
//   css-radius         `border-radius` (any corner) outside packages/theme and
//                      packages/ui, in CSS, SVG, MDX or inside a JS/TS string
//   svg-radius         an `rx`/`ry` corner on an SVG `<rect>` outside packages/ui and packages/theme
//   neon-import        an ATELIER route importing packages/ui/neon
//   token-ceiling      a radius token above 0.625rem other than `full`
//
// Modes (baseline logic in tooling/gate-baseline.mjs):
//   node tooling/verify-radius.mjs                  ratchet against tooling/verification/radius-baseline.json
//   node tooling/verify-radius.mjs --strict         fails on any finding
//   node tooling/verify-radius.mjs --write-baseline
//   node tooling/verify-radius.mjs --self-test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { compare, runGate, trackedFiles } from './gate-baseline.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const BASELINE = join(root, 'tooling/verification/radius-baseline.json');
const args = process.argv.slice(2);
const filePattern = /^(apps|packages)\/.*\.(?:[cm]?[jt]sx?|css|mdx|svg)$/;
const buildOutput = /(?:^|\/)(?:node_modules|\.next|\.medusa|\.expo|dist|build|vendor|vendors)(?:\/|$)|(?:\.gen\.|\/importMap\.js$)/;
// public/ holds copied runtimes (Skia, Rive) for code; its SVG and MDX are still authored files.
const excluded = (p) => buildOutput.test(p) || (/(?:^|\/)public\//.test(p) && !/\.(?:svg|mdx)$/.test(p));
// The round-on-purpose components (decision 2). A status dot gets its own
// component file; there is no per-line exemption.
const roundFiles = /^packages\/ui\/(?:Avatar[^/]*|Switch[^/]*|StatusDot[^/]*|LoadingSkeleton[^/]*|progress\/[^/]+)$/;
const kitOrTheme = /^packages\/(?:ui|theme)\//;
// ATELIER routes: the storefront, account, dashboard and their screens. Labs
// routes and the kit itself may keep the neon shapes (decision 1).
const atelierRoute = /^(?:apps\/web\/app\/\(shell\)\/(?!labs\/)|apps\/mobile\/app\/(?!.*\/labs\/)|apps\/admin-vite\/src\/|packages\/app\/(?!screens\/labs\/)|packages\/payload\/src\/admin\/)/;
const neonImport = /from\s+['"](?:@acme\/ui\/neon(?:\/[^'"]*)?|(?:\.\.?\/)+(?:ui\/)?neon(?:\/[^'"]*)?)['"]/;

const prefix = String.raw`(?<![\w-])(?:[a-z0-9-]+:)*rounded(?:-[trblse]{1,2})?`;
const RE = {
  none: new RegExp(`${prefix}-none\\b`, 'g'),
  arbitrary: new RegExp(`${prefix}-(?:\\[[^\\]]*\\]|\\([^)]*\\))`, 'g'),
  full: new RegExp(`${prefix}-full\\b`, 'g'),
  // borderRadius, borderTopLeftRadius…: plain, 'quoted', "quoted", `quoted`, [computed], or assigned.
  inlineKey: /(?:\[\s*)?(['"`]?)\bborder(?:Top|Bottom)?(?:Left|Right|Start|End)?Radius\1(?:\s*\])?\s*:|\.border(?:Top|Bottom)?(?:Left|Right|Start|End)?Radius\s*=(?!=)/g,
  cssRadius: /\bborder(?:-(?:top|bottom|start|end)(?:-(?:left|right|start|end))?)?-radius\s*:/g,
  svgRect: /<rect\b[^>]*\s(?:rx|ry)\s*=/g,
};

export function findRadius(source, path) {
  const findings = [];
  const code = /\.(?:[cm]?[jt]sx?|mdx)$/.test(path);
  const outsideKit = !kitOrTheme.test(path);
  source.split('\n').forEach((text, i) => {
    const add = (rule, match) => findings.push({ path, line: i + 1, rule, match, text });
    if (code) {
      for (const m of text.matchAll(RE.none)) add('rounded-none', m[0]);
      for (const m of text.matchAll(RE.arbitrary)) add('rounded-arbitrary', m[0]);
      if (!roundFiles.test(path)) for (const m of text.matchAll(RE.full)) add('rounded-full', m[0]);
      if (outsideKit) for (const m of text.matchAll(RE.inlineKey)) add('inline-radius', m[0]);
      if (atelierRoute.test(path) && neonImport.test(text)) add('neon-import', text.trim());
    }
    if (outsideKit) {
      for (const m of text.matchAll(RE.cssRadius)) add('css-radius', m[0]);
      for (const m of text.matchAll(RE.svgRect)) add('svg-radius', m[0]);
    }
  });
  return findings;
}

/** Radius tokens above the ceiling, read from the token module itself. */
async function tokenFindings() {
  const { radius, radiusRoles, RADIUS_CEILING_REM } = await import('../packages/theme/tokens.ts');
  return Object.entries({ ...radius, ...radiusRoles })
    .filter(([name, value]) => name !== 'full' && !(value.endsWith('rem') && Number.parseFloat(value) <= RADIUS_CEILING_REM))
    .map(([name, value]) => ({ path: 'packages/theme/tokens.ts', line: 0, rule: 'token-ceiling', match: `${name}: ${value}`, text: `${name}: ${value}` }));
}

if (args.includes('--self-test')) {
  const rules = (src, path) => findRadius(src, path).map((f) => f.rule);
  const app = 'packages/app/screens/Fixture.tsx';
  assert.deepEqual(rules("<View className='rounded-none md:rounded-none rounded-t-none' />", app), ['rounded-none', 'rounded-none', 'rounded-none']);
  assert.deepEqual(rules("<View className='rounded-[4px] rounded-t-[2px]' />", app), ['rounded-arbitrary', 'rounded-arbitrary']);
  assert.deepEqual(rules("<View className='rounded-(--my-radius) rounded-tl-(--x)' />", app), ['rounded-arbitrary', 'rounded-arbitrary']);
  assert.deepEqual(rules("<View className='rounded-md rounded-lg rounded-control rounded-media' />", app), []);
  // rounded-full: only the round-on-purpose components; a comment does not exempt a line.
  assert.deepEqual(rules("<View className='size-2 rounded-full' /> {/* radius: status dot */}", app), ['rounded-full']);
  assert.deepEqual(rules("<View className='rounded-full' />", 'packages/ui/Badge.tsx'), ['rounded-full']);
  for (const ok of ['packages/ui/Avatar.web.tsx', 'packages/ui/Switch.ios.tsx', 'packages/ui/StatusDot.tsx', 'packages/ui/progress/ArrowLoader.tsx']) {
    assert.deepEqual(rules("<View className='rounded-full' />", ok), [], ok);
  }
  // inline radius: plain, quoted, computed, template-quoted, per corner, assigned.
  assert.deepEqual(rules('const s = { borderRadius: 4, borderTopLeftRadius: 2 };', app), ['inline-radius', 'inline-radius']);
  assert.deepEqual(rules("const s = { 'borderRadius': 4, \"borderRadius\": 4, [\"borderRadius\"]: 4, [`borderBottomRightRadius`]: 1 };", app), ['inline-radius', 'inline-radius', 'inline-radius', 'inline-radius']);
  assert.deepEqual(rules('el.style.borderRadius = "4px"; if (el.style.borderRadius === "0") {}', app), ['inline-radius']);
  assert.deepEqual(rules('const s = { borderRadius: 4 };', 'packages/ui/Card.tsx'), []);
  // border-radius in strings and CSS, any scanned file type outside the kit and theme.
  assert.deepEqual(rules('const css = `.a { border-radius: 4px; border-top-left-radius: 2px }`;', app), ['css-radius', 'css-radius']);
  assert.deepEqual(rules("<View style='border-radius: 4px' />", 'apps/web/app/x.tsx'), ['css-radius']);
  assert.deepEqual(rules('a { border-radius: 4px; border-end-start-radius: 2px }', 'apps/web/app/x.css'), ['css-radius', 'css-radius']);
  assert.deepEqual(rules('a { border-radius: 4px }', 'packages/theme/theme.css'), []);
  assert.deepEqual(rules("<rect x='0' rx='4' />", 'apps/storybook/public/logo.svg'), ['svg-radius']);
  assert.deepEqual(rules("<svg><path style='border-radius: 2px' /></svg>", 'apps/storybook/public/logo.svg'), ['css-radius']);
  assert.deepEqual(rules("<Box className='rounded-none' />", 'apps/web/content/page.mdx'), ['rounded-none']);
  assert.equal(excluded('apps/storybook/public/logo.svg'), false);
  assert.equal(excluded('apps/web/public/skia/canvaskit.js'), true);
  // neon: only ATELIER routes.
  assert.deepEqual(rules("import { CornerCutFrame } from '@acme/ui/neon';", app), ['neon-import']);
  assert.deepEqual(rules("import { CornerCutFrame } from '@acme/ui/neon';", 'packages/app/screens/labs/directions/X.tsx'), []);
  // Ratchet: keyed by path, rule and line text; new, swapped and removed findings all fail.
  const f = (text) => ({ path: 'p', rule: 'r', text, line: 1 });
  const base = { 'p|r|a': 1 };
  assert.deepEqual(compare([f('a')], base), { added: [], stale: [] });
  assert.deepEqual(compare([f('  a  ')], base), { added: [], stale: [] }, 'indentation does not change the key');
  assert.equal(compare([f('a'), f('a')], base).added.length, 1);
  assert.equal(compare([f('b')], base).added.length, 1, 'a swapped finding in a baselined file is new');
  assert.equal(compare([f('b')], base).stale.length, 1, 'the swapped-out finding is stale');
  assert.equal(compare([], base).stale.length, 1, 'a fixed finding needs the baseline rewritten');
  console.log('Radius gate self-tests passed.');
  process.exit(0);
}

const paths = trackedFiles(root, filePattern, excluded);
const findings = [...(await tokenFindings())];
for (const path of paths) findings.push(...findRadius(readFileSync(join(root, path), 'utf8'), path));
const byRule = {};
for (const f of findings) byRule[f.rule] = (byRule[f.rule] ?? 0) + 1;
runGate({
  name: 'Radius gate',
  findings,
  baselinePath: BASELINE,
  args,
  summary: `Radius gate: ${paths.length} files, ${findings.length} findings in ${new Set(findings.map((f) => f.path)).size} files (${Object.entries(byRule).map(([r, n]) => `${r} ${n}`).join(', ') || 'none'}).`,
});
