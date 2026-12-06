// Colour gate (spec GATES): no colour literal outside packages/theme, where
// tokens.ts is the only source of colour values and theme.css,
// theme-native.css and role-maps.css are generated from it. Code that needs a
// colour value at runtime (Skia, Rive, canvas, native appearance APIs) imports
// it from @acme/theme. The contrast half of the gate is
// packages/theme/contrast.test.ts, which `pnpm test` runs.
//
//   hex        #RGB, #RGBA, #RRGGBB, #RRGGBBAA
//   function   rgb(), rgba(), hsl(), hsla(), hwb(), lab(), lch(), oklab(), oklch(), color()
//
// Modes (baseline logic in tooling/gate-baseline.mjs):
//   node tooling/verify-colour.mjs                  ratchet against tooling/verification/colour-baseline.json
//   node tooling/verify-colour.mjs --strict         fails on any finding
//   node tooling/verify-colour.mjs --write-baseline
//   node tooling/verify-colour.mjs --self-test
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { compare, runGate, trackedFiles } from './gate-baseline.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const BASELINE = join(root, 'tooling/verification/colour-baseline.json');
const args = process.argv.slice(2);
const filePattern = /^(apps|packages)\/.*\.(?:[cm]?[jt]sx?|css)$/;
const buildOutput = /(?:^|\/)(?:node_modules|\.next|\.medusa|\.expo|dist|build|public|vendor|vendors)(?:\/|$)|(?:\.gen\.|\/importMap\.js$)/;
const tokenSource = /^packages\/theme\//;
// A `#` that starts a colour. Not preceded by a word character (`/docs#intro`,
// `page#ff`), `&` (`&#123;`) or another `#`. A `#` after `/`, `-`, a quote or a
// space is a colour candidate: `/#fff` and `x-#abc` are reported.
const hex = /(?<![\w&#])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;
const fn = /(?<![\w-])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(\s*(?:[\d.+-]|from\b|var\(|srgb|display-p3)/gi;

export function findColour(source, path) {
  if (tokenSource.test(path)) return [];
  const findings = [];
  source.split('\n').forEach((text, i) => {
    for (const m of text.matchAll(hex)) {
      // Numeric issue references in prose comments are common. Keep checking
      // numeric colour strings, CSS declarations and examples in comments.
      const prefix = text.slice(0, m.index);
      const comment = /^\s*(?:\/\/|\/\*|\*)/.test(text);
      if (comment && /^#\d+$/.test(m[0]) && /(?:^|[\s(])$/.test(prefix)) continue;
      findings.push({ path, line: i + 1, rule: 'hex', match: m[0], text });
    }
    for (const m of text.matchAll(fn)) findings.push({ path, line: i + 1, rule: 'function', match: m[0], text });
  });
  return findings;
}

if (args.includes('--self-test')) {
  const matches = (src, path = 'packages/app/x.tsx') => findColour(src, path).map((f) => f.match);
  assert.deepEqual(matches("const a = '#FFF'; const b = '#4A5A42'; const c = '#00000080';"), ['#FFF', '#4A5A42', '#00000080']);
  // After `/` or `-` a hex is still a colour.
  assert.deepEqual(matches("url('/#fff') 'x-#abc' bg:#123"), ['#fff', '#abc', '#123']);
  // URLs, anchors, entities and ids are not.
  assert.deepEqual(matches("href='#main' href='/docs#intro' href='https://a.b/c#add' '&#123;' '&#x27;' id='page#ff' '##fff'"), []);
  assert.deepEqual(matches("const ref = '#ff00ff-shadow';"), []);
  assert.deepEqual(matches("// PR #132 (issue #105): '#123'"), ['#123']);
  assert.deepEqual(matches("const bg = '#123'"), ['#123']);
  // Functional colours.
  assert.deepEqual(matches("const s = 'rgb(0 0 0)'; const t = 'rgba(0, 0, 0, 0.4)'; const u = 'hsl(120 50% 50%)';"), ['rgb(0', 'rgba(0', 'hsl(1']);
  assert.deepEqual(matches("const v = 'oklch(0.7 0.1 120)'; const w = 'hsla(-10, 5%, 5%, .5)'; const x = 'color(display-p3 1 0 0)';"), ['oklch(0', 'hsla(-', 'color(display-p3']);
  assert.deepEqual(matches('a { color: rgb(var(--c)); background: lab(50 0 0) }', 'apps/web/app/x.css'), ['rgb(var(', 'lab(5']);
  // A function name that is not a colour call is not reported.
  assert.deepEqual(matches("const rgbToHex = (rgb) => toRgb(rgb); colorize(x); const hslValue = 1;"), []);
  assert.deepEqual(matches("'#FFF' rgb(0 0 0)", 'packages/theme/tokens.ts'), []);
  // Ratchet: keyed by path, rule and line text.
  const f = (text) => ({ path: 'p', rule: 'hex', text, line: 1 });
  assert.equal(compare([f("'#000'")], { "p|hex|'#000'": 1 }).added.length, 0);
  assert.equal(compare([f("'#111'")], { "p|hex|'#000'": 1 }).added.length, 1, 'a swapped literal in a baselined file is new');
  assert.equal(compare([], { "p|hex|'#000'": 1 }).stale.length, 1, 'a removed literal needs the baseline rewritten');
  console.log('Colour gate self-tests passed.');
  process.exit(0);
}

const paths = trackedFiles(root, filePattern, (p) => buildOutput.test(p));
const findings = paths.flatMap((path) => findColour(readFileSync(join(root, path), 'utf8'), path));
const byRule = {};
for (const f of findings) byRule[f.rule] = (byRule[f.rule] ?? 0) + 1;
runGate({
  name: 'Colour gate',
  findings,
  baselinePath: BASELINE,
  args,
  summary: `Colour gate: ${paths.length} files, ${findings.length} colour literals outside packages/theme in ${new Set(findings.map((f) => f.path)).size} files (${Object.entries(byRule).map(([r, n]) => `${r} ${n}`).join(', ') || 'none'}).`,
});
