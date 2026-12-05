const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { dirname, resolve } = require('node:path');
const { test } = require('node:test');

const uniwind = require.resolve('uniwind/package.json', { paths: [__dirname] });
const reference = require(require.resolve('culori/require', { paths: [dirname(uniwind)] }));
const candidate = require('../../../vendor/culori-native/runtime.cjs');
const theme = readFileSync(resolve(__dirname, '../../../packages/theme/theme-native.css'), 'utf8');
const themeColors = theme.match(/(?:oklch|oklab|hsl|rgb|color)\([^\n;)]+\)|#[0-9a-fA-F]{3,8}\b/g) ?? [];

test('native runtime preserves parse, opacity, and interpolation from upstream Culori', () => {
  assert.deepEqual(Object.keys(candidate).sort(), ['formatHex', 'formatHex8', 'interpolate', 'parse']);
  const colors = new Set([
    ...themeColors, 'red', 'rebeccapurple', 'transparent', '#13f6', '#12345678',
    'rgb(5 10 15 / 50%)', 'hsl(65 20% 50%)', 'hwb(60 20% 20%)', 'lab(55% 35 -20)',
    'lch(55% 29 175)', 'oklab(0.7 0.2 -0.1)', 'oklch(0.63 0.12 250)',
    'color(srgb 0.11 0.31 0.71 / 0.2)', 'color(srgb-linear 0.2 0.3 0.4)',
    'color(display-p3 0.5 0.4 0.2)', 'color(a98-rgb 0.4 0.2 0.7)', 'color(prophoto-rgb 0.4 0.2 0.7)',
    'color(rec2020 0.4 0.2 0.7)', 'color(xyz 0.25 0.2 0.3)', 'color(xyz-d50 0.2 0.4 0.3)',
    'color(--hsv 48 0.5 0.7)', 'color(--yiq .5 .2 .1)', 'color(--cubehelix 80 .3 .5)', 'not-a-color',
  ]);
  assert.ok(colors.size >= 100, 'theme fixture was collected');
  for (const color of colors) {
    const parsed = reference.parse(color);
    assert.deepEqual(candidate.parse(color), parsed, color);
    if (!parsed) continue;
    for (const weight of [0, 0.1, 0.5, 0.9, 1]) {
      const alpha = (parsed.alpha ?? 1) * weight;
      assert.equal(candidate.formatHex8({ ...parsed, alpha }), reference.formatHex8({ ...parsed, alpha }), color);
      for (const mix of ['white', '#5171ae', '#f4c3b8', 'color(display-p3 .5 .21 .87)']) {
        assert.equal(candidate.formatHex(candidate.interpolate([mix, color])(weight)),
          reference.formatHex(reference.interpolate([mix, color])(weight)), color);
      }
    }
  }
});
