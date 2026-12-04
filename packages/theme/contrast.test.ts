import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  FORBIDDEN,
  PAIRS,
  THRESHOLD,
  contrastRatio,
  measure,
  measureForbidden,
  measureRoleMaps,
  relativeLuminance,
} from './contrast.ts';
import {
  RADIUS_CEILING_REM, ROLE_MAP, motion, motionTokens, radius, radiusRoles, roleMaps, semantic, typeRamp, type MotionToken,
} from './tokens.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const r2 = (n: number) => Math.round(n * 100) / 100;

test('WCAG 2.2 math', () => {
  assert.equal(relativeLuminance('#FFFFFF'), 1);
  assert.equal(relativeLuminance('#000000'), 0);
  assert.equal(r2(contrastRatio('#FFFFFF', '#000000')), 21);
  assert.equal(contrastRatio('#BEC0C2', '#BEC0C2'), 1);
  // The classic AA boundary grey.
  assert.equal(r2(contrastRatio('#767676', '#FFFFFF')), 4.54);
  // Order does not matter.
  assert.equal(contrastRatio('#0058F8', '#F8F8F8'), contrastRatio('#F8F8F8', '#0058F8'));
  // Black at 0x80 alpha over white composites to #7F7F7F.
  assert.equal(r2(contrastRatio('#00000080', '#FFFFFF')), r2(contrastRatio('#7F7F7F', '#FFFFFF')));
});

test('every used text and UI pair clears its WCAG threshold', async (t) => {
  for (const pair of PAIRS) {
    if (pair.role === 'decorative' || pair.role === 'disabled') continue;
    for (const m of measure(pair)) {
      await t.test(`${pair.id} [${m.mode}]`, () => {
        assert.ok(
          m.pass,
          `${pair.fg} ${m.fgHex} on ${pair.bg.join(' + ')} ${m.bgHex} is ${m.ratio.toFixed(2)}:1, ` +
            `${pair.role} needs ${THRESHOLD[pair.role]}:1. Used at ${pair.usedAt.join(', ') || '(token contract)'}`,
        );
      });
    }
  }
});

test('decision 4: every candidate role map clears its pairs, light and dark', async (t) => {
  for (const m of measureRoleMaps()) {
    await t.test(`${m.map} ${m.pair.id} [${m.mode}]`, () => {
      assert.ok(m.pass, `${m.map}: ${m.pair.fg} ${m.fgHex} on ${m.pair.bg.join(' + ')} ${m.bgHex} is ${m.ratio.toFixed(2)}:1, needs ${m.threshold}:1`);
    });
  }
});

test('decision 4: the roles are separated', () => {
  for (const [id, map] of Object.entries(roleMaps)) {
    for (const mode of ['light', 'dark'] as const) {
      const v = (role: keyof typeof map) => map[role][mode];
      // Paper page lighter than the stone wells; raised surfaces lighter than the page.
      assert.ok(relativeLuminance(v('bg')) > relativeLuminance(v('surface-sunken')), `${id} ${mode}: page is not lighter than the wells`);
      assert.ok(relativeLuminance(v('surface-raised')) > relativeLuminance(v('bg')), `${id} ${mode}: raised is not lighter than the page`);
      // One CTA colour: nothing else in the map shares its value except the ink it may be made of.
      assert.notEqual(v('cta'), v('accent'), `${id} ${mode}: CTA and accent share a colour`);
      assert.notEqual(v('cta'), v('structure'), `${id} ${mode}: CTA and structure share a colour`);
      assert.notEqual(v('accent'), v('structure'), `${id} ${mode}: accent and structure share a colour`);
    }
  }
  assert.deepEqual(
    Object.fromEntries(Object.keys(roleMaps[ROLE_MAP]).map((k) => [k, semantic[k as keyof typeof semantic]])),
    roleMaps[ROLE_MAP],
    'semantic does not carry the chosen role map',
  );
});

test('decision 2: no radius token above the 10px ceiling', () => {
  const rem = (v: string) => (v.endsWith('rem') ? Number.parseFloat(v) : Number.NaN);
  for (const [name, value] of Object.entries({ ...radius, ...radiusRoles })) {
    if (name === 'full') continue;
    assert.ok(rem(value) <= RADIUS_CEILING_REM, `radius ${name} is ${value}`);
  }
  assert.equal(radiusRoles.control, '0.5rem');
  assert.equal(radiusRoles.media, '0.625rem');
  assert.equal(radiusRoles.surface, '0.625rem');
});

test('exempt pairs say why', () => {
  for (const p of PAIRS) {
    if (p.role === 'decorative' || p.role === 'disabled') {
      assert.ok(p.reason && p.reason.length > 10, `${p.id} is ${p.role} without a reason`);
      assert.ok(p.usedAt.length > 0, `${p.id} is ${p.role} but names no usage`);
    }
  }
});

test('pair ids are unique and every cited file exists', () => {
  const ids = new Set<string>();
  for (const p of PAIRS) {
    assert.ok(!ids.has(p.id), `duplicate pair id ${p.id}`);
    ids.add(p.id);
    for (const at of p.usedAt) {
      const [file, line] = at.split(':') as [string, string];
      const abs = join(ROOT, file);
      assert.ok(existsSync(abs), `${p.id}: ${file} does not exist`);
      const lines = readFileSync(abs, 'utf8').split('\n').length;
      assert.ok(Number(line) >= 1 && Number(line) <= lines, `${p.id}: ${at} is past the end of the file`);
    }
  }
});

test('the rendered kit icon uses the measured focus ring', () => {
  const source = (path: string) => readFileSync(join(ROOT, path), 'utf8');
  assert.match(source('packages/ui/IconButton.tsx'), /return <KitIconButton\s/);
  assert.match(source('packages/ui/KitIconButton.tsx'), /className=\{\x60\$\{CONTROL_BASE\}/);
  assert.match(source('packages/ui/control-look.ts'), /export const CONTROL_BASE\s*=[^;]*\$\{FOCUS_RING\}/s);
});

test('Law 10: every semantic token is measured', () => {
  const measured = new Set(PAIRS.flatMap((p) => [p.fg, ...p.bg]).map((n) => n.split('/')[0]));
  for (const token of Object.keys(semantic)) {
    assert.ok(measured.has(token), `semantic token "${token}" has no contrast measurement`);
  }
});

test('§0A.2: every motion token has an authored reduced-motion sibling', () => {
  const durations = new Set(Object.values(motion.duration).map((d) => Number.parseInt(d, 10)));
  for (const [name, { full, reduced }] of Object.entries(motionTokens) as [string, MotionToken][]) {
    assert.notDeepEqual(reduced, full, `${name}: reduced is a copy of full`);
    // Reduced never adds movement: no scale or travel, and never longer than full.
    if (reduced.kind === 'tween') {
      assert.equal(reduced.scale, undefined, `${name}: reduced scales`);
      assert.equal(reduced.risePt, undefined, `${name}: reduced rises`);
      assert.equal(reduced.slidePt, undefined, `${name}: reduced slides`);
      if (full.kind === 'tween') assert.ok(reduced.durationMs <= full.durationMs, `${name}: reduced is slower than full`);
    }
    assert.notEqual(reduced.kind, 'breathe', `${name}: reduced loops`);
    assert.notEqual(reduced.kind, 'blink', `${name}: reduced blinks`);
    // WCAG 2.3.1: no more than three flashes in any one-second window. A burst
    // is `count` flashes; bursts repeat far apart, so one window sees one burst.
    if (full.kind === 'blink') {
      const period = full.onMs + full.offMs;
      const perSecond = Math.min(full.count, Math.floor(1000 / period) + 1);
      assert.ok(perSecond <= 3, `${name}: ${perSecond} flashes in one second`);
      assert.ok(full.intervalMs >= full.count * period + 1000, `${name}: bursts overlap one second window`);
    }
    // UI tweens reuse the duration scale.
    if (full.kind === 'tween') {
      assert.ok(durations.has(full.durationMs), `${name}: ${full.durationMs} ms is off the motion.duration scale`);
    }
  }
});

test('type ramp: nothing under 13 pt, line height at least the size', () => {
  for (const [name, t] of Object.entries(typeRamp)) {
    assert.ok(t.sizePt >= 13, `${name} is ${t.sizePt} pt`);
    assert.ok(t.lineHeightPt >= t.sizePt, `${name} line height under its size`);
  }
});

test('§1.3 forbidden pairs still measure under threshold', () => {
  for (const f of FORBIDDEN) {
    const { ratio, threshold } = measureForbidden(f);
    assert.ok(ratio < threshold, `${f.id} now measures ${ratio.toFixed(2)}:1; the rule is stale`);
  }
});

// Same-line scan of class strings. tv() slot maps and tone tables put a face
// and its label on one line, so this catches the table-driven cases; it does
// not follow classes composed across lines.
const SCAN_DIRS = ['packages/ui', 'packages/app', 'apps/web/app', 'apps/web/components', 'apps/mobile/app', 'apps/mobile/components'];
const RULES: { name: string; a: RegExp; b: RegExp }[] = [
  // In dark mode bg-primary is brand orange, so white on it is white-on-orange too.
  { name: 'white on orange', a: /\b(?:text-white|text-ink-50)\b(?!\/)/, b: /\bbg-(?:orange-500|primary)\b(?!\/|-)/ },
  { name: 'orange on royal', a: /\b(?:text|border|stroke|fill)-orange-\d+\b/, b: /\bbg-royal-\d+\b(?!\/)/ },
];

function* sourceFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const abs = join(dir, name);
    if (statSync(abs).isDirectory()) yield* sourceFiles(abs);
    else if (/\.tsx?$/.test(name) && !/\.(stories|test)\.tsx?$/.test(name)) yield abs;
  }
}

test('§1.3: no white-on-orange or orange-on-royal in component code', () => {
  const hits: string[] = [];
  for (const d of SCAN_DIRS) {
    const dir = join(ROOT, d);
    if (!existsSync(dir)) continue;
    for (const file of sourceFiles(dir)) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        for (const r of RULES) {
          if (r.a.test(line) && r.b.test(line)) hits.push(`${r.name}: ${file.slice(ROOT.length + 1)}:${i + 1}`);
        }
      });
    }
  }
  assert.deepEqual(hits, []);
});

test('the contrast tables in the docs match the registry', async () => {
  const { render } = await import('./contrast-docs.ts');
  for (const file of ['docs/design/CONTRAST.md', 'docs/DESIGN_SYSTEM.md']) {
    const text = readFileSync(join(ROOT, file), 'utf8');
    assert.equal(render(file, text), text, `${file} is stale; run: node packages/theme/contrast-docs.ts`);
  }
});
