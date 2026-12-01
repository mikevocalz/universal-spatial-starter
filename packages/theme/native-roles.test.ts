import assert from 'node:assert/strict';
import test from 'node:test';
import { AAA, NATIVE_ROLE_PAIRS, measureNative } from './native-contrast.ts';
import {
  MATERIAL_ROLES,
  SWIFTUI_COLORS,
  materialColorOverrides,
  roleHex,
  roleToken,
  swiftUIColors,
} from './native-roles.ts';
import { semantic } from './tokens.ts';

// The `MaterialColors` keys in @expo/ui 58.0.30 (jetpack-compose/colors.d.ts).
// MATERIAL_ROLES may leave a role out on purpose, never name one that is not here.
const MATERIAL_COLOR_KEYS = new Set([
  'primary', 'onPrimary', 'primaryContainer', 'onPrimaryContainer', 'inversePrimary',
  'secondary', 'onSecondary', 'secondaryContainer', 'onSecondaryContainer',
  'tertiary', 'onTertiary', 'tertiaryContainer', 'onTertiaryContainer',
  'background', 'onBackground', 'surface', 'onSurface', 'surfaceVariant', 'onSurfaceVariant',
  'surfaceTint', 'inverseSurface', 'inverseOnSurface', 'error', 'onError', 'errorContainer',
  'onErrorContainer', 'outline', 'outlineVariant', 'scrim', 'surfaceBright', 'surfaceDim',
  'surfaceContainer', 'surfaceContainerHigh', 'surfaceContainerHighest', 'surfaceContainerLow',
  'surfaceContainerLowest', 'primaryFixed', 'primaryFixedDim', 'onPrimaryFixed',
  'onPrimaryFixedVariant', 'secondaryFixed', 'secondaryFixedDim', 'onSecondaryFixed',
  'onSecondaryFixedVariant', 'tertiaryFixed', 'tertiaryFixedDim', 'onTertiaryFixed', 'onTertiaryFixedVariant',
]);
const LEFT_TO_HOST = ['scrim', ...[...MATERIAL_COLOR_KEYS].filter((k) => /Fixed/.test(k))];

test('every Material role is a MaterialColors key, and only scrim and *Fixed are left to the Host', () => {
  for (const role of Object.keys(MATERIAL_ROLES)) assert.ok(MATERIAL_COLOR_KEYS.has(role), `${role} is not a MaterialColors key`);
  const missing = [...MATERIAL_COLOR_KEYS].filter((k) => !(k in MATERIAL_ROLES));
  assert.deepEqual(missing.sort(), [...LEFT_TO_HOST].sort());
});

test('overrides resolve each role to its token in #RRGGBBAA form', () => {
  for (const scheme of ['light', 'dark'] as const) {
    const o = materialColorOverrides(scheme);
    assert.equal(o.primary, `${semantic.accent[scheme].toUpperCase()}FF`);
    assert.equal(o.onPrimary, `${semantic['on-accent'][scheme].toUpperCase()}FF`);
    assert.equal(o.surface, `${semantic['surface-raised'][scheme].toUpperCase()}FF`);
    for (const [role, hex] of Object.entries(o)) assert.match(hex, /^#[0-9A-F]{8}$/, `${scheme} ${role}`);
    const sw = swiftUIColors(scheme);
    assert.equal(sw.tint, `${semantic.accent[scheme].toUpperCase()}FF`);
    assert.equal(sw.onProminent, `${semantic['on-cta'][scheme].toUpperCase()}FF`);
  }
});

test('every role resolves per scheme, so neither scheme is forced on the other', () => {
  const light = materialColorOverrides('light');
  const dark = materialColorOverrides('dark');
  for (const role of Object.keys(MATERIAL_ROLES) as (keyof typeof MATERIAL_ROLES)[]) {
    assert.notEqual(light[role], dark[role], `Material ${role} is the same in light and dark`);
  }
  const sl = swiftUIColors('light');
  const sd = swiftUIColors('dark');
  for (const role of Object.keys(SWIFTUI_COLORS) as (keyof typeof SWIFTUI_COLORS)[]) {
    assert.notEqual(sl[role], sd[role], `SwiftUI ${role} is the same in light and dark`);
  }
});

test('inverse roles take the other scheme; per-scheme roles keep Material container order', () => {
  assert.deepEqual(roleToken(MATERIAL_ROLES.inversePrimary, 'light'), { token: 'accent', scheme: 'dark' });
  assert.equal(roleHex(MATERIAL_ROLES.inversePrimary, 'dark'), semantic.accent.light);
  // Lowest is the lightest container in light and the darkest in dark.
  assert.equal(roleHex(MATERIAL_ROLES.surfaceContainerLowest, 'light'), semantic['surface-raised'].light);
  assert.equal(roleHex(MATERIAL_ROLES.surfaceContainerLowest, 'dark'), semantic['surface-sunken'].dark);
});

test('every mapped role appears in a measured pair', () => {
  const used = { material: new Set<string>(), swiftui: new Set<string>() };
  for (const p of NATIVE_ROLE_PAIRS) {
    used[p.toolkit].add(p.fg);
    for (const l of p.bg) used[p.toolkit].add(typeof l === 'string' ? l : l[0]);
  }
  for (const role of Object.keys(MATERIAL_ROLES)) assert.ok(used.material.has(role), `Material role ${role} is not measured`);
  for (const role of Object.keys(SWIFTUI_COLORS)) assert.ok(used.swiftui.has(role), `SwiftUI role ${role} is not measured`);
});

test('every native text and UI pair clears WCAG AA in light and dark', async (t) => {
  for (const pair of NATIVE_ROLE_PAIRS) {
    if (pair.role === 'decorative' || pair.role === 'disabled') {
      assert.ok(pair.reason && pair.reason.length > 10, `${pair.id} is ${pair.role} without a reason`);
      continue;
    }
    for (const m of measureNative(pair)) {
      await t.test(`${pair.id} [${m.scheme}]`, () => {
        assert.ok(m.passAA, `${pair.fg} ${m.fgHex} on ${m.bgHex} is ${m.ratio.toFixed(2)}:1, ${pair.role} needs ${m.aa}:1 (${pair.control})`);
      });
    }
  }
});

test('AAA is reported for text only', () => {
  assert.deepEqual(Object.keys(AAA).sort(), ['large-text', 'text']);
  const ui = NATIVE_ROLE_PAIRS.find((p) => p.role === 'ui')!;
  assert.equal(measureNative(ui)[0]!.passAAA, undefined);
});

test('pair ids are unique and Material rows link a spec', () => {
  const ids = new Set<string>();
  for (const p of NATIVE_ROLE_PAIRS) {
    assert.ok(!ids.has(p.id), `duplicate id ${p.id}`);
    ids.add(p.id);
    if (p.toolkit === 'material') assert.match(p.source, /^https:\/\/m3\.material\.io\/components\/[a-z-]+\/specs$/);
  }
});
