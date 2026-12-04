import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveSpatialWorkspaceLayout, SPATIAL_SURFACE_GAP as gap, type SpatialMainWindow } from './spatial-workspace-layout.ts';

const configured: SpatialMainWindow = { widthDp: 1280, heightDp: 800 };
const layout = (rowWidth: number, rowHeight: number, requestedOpen = false, mainWindow = configured, enabled = true, rightInset = 0) =>
  resolveSpatialWorkspaceLayout({ rowWidth, rowHeight, enabled, requestedOpen, mainWindow, rightInset });

function assertRatio(main: ReturnType<typeof layout>, config = configured) {
  assert.ok(Math.abs(main.mainWidth / main.mainHeight - config.widthDp / config.heightDp) < 1e-9);
}

test('one 12-point separation and unmodified nonspatial layout', () => {
  assert.equal(gap, 12);
  assert.deepEqual(layout(900, 700, true, configured, false, 20), {
    canOpen: false, panelOpen: false, panelWidth: 0, mainWidth: 900, mainHeight: 700, rightInset: 0,
  });
});
test('the main surface always follows the configured ratio, including narrow or tall windows', () => {
  for (const [width, height] of [[1280, 800], [700, 1000], [1600, 450], [400, 300], [2560, 1600]]) {
    const result = layout(width!, height!);
    assertRatio(result);
    assert.ok(result.mainWidth <= width! && result.mainHeight <= height!);
    assert.ok(result.mainWidth <= configured.widthDp && result.mainHeight <= configured.heightDp);
  }
});
test('the panel never changes the main size when spare space is available', () => {
  const closed = layout(1712, 800);
  const open = layout(1712, 800, true);
  assert.equal(open.panelOpen, true);
  assert.deepEqual([open.mainWidth, open.mainHeight], [closed.mainWidth, closed.mainHeight]);
  assert.deepEqual([open.mainWidth, open.mainHeight], [1280, 800]);
  assert.equal(open.panelWidth, 400);
});
test('a constrained in-app host scales both axes together rather than squeezing the primary surface', () => {
  for (const width of [832, 900, 1120, 1280, 1600, 2560]) {
    const open = layout(width, 800, true, configured, true, 20);
    assert.equal(open.panelOpen, true);
    assertRatio(open);
    assert.ok(open.mainWidth >= 480);
    assert.ok(open.panelWidth >= 320 && open.panelWidth <= 400);
    assert.ok(open.mainWidth + open.panelWidth + gap + open.rightInset <= width + 1e-9);
  }
});
test('changing the config changes the aspect ratio without changing layout code', () => {
  const portrait = { widthDp: 900, heightDp: 1200 };
  const cinema = { widthDp: 1600, heightDp: 900 };
  for (const config of [portrait, cinema]) {
    assertRatio(layout(1400, 1000, false, config), config);
    const open = layout(1400, 1000, true, config);
    assert.equal(open.panelOpen, true);
    assertRatio(open, config);
  }
});
test('unfittable or invalid bounds cannot open the contextual panel', () => {
  assert.equal(layout(811, 800, true).canOpen, false);
  assert.equal(layout(812, 800, true).canOpen, true);
  assert.equal(layout(812, 800, true, configured, true, 1).canOpen, false);
  assert.equal(layout(1280, 200, true).canOpen, false);
  for (const width of [NaN, Infinity, -1, 0]) assert.equal(layout(width, 800, true).panelOpen, false);
  for (const config of [{ widthDp: 0, heightDp: 800 }, { widthDp: 1280, heightDp: NaN }]) {
    const result = layout(1280, 800, true, config);
    assert.equal(result.panelOpen, false);
    assert.equal(result.mainWidth, 0);
    assert.equal(result.mainHeight, 0);
  }
});
