import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveSpatialWorkspaceLayout as layout, SPATIAL_SURFACE_GAP as gap } from './spatial-workspace-layout.ts';

test('spatial panels have one shared 12-point separation', () => {
  assert.equal(gap, 12);
});
test('closed panels consume no space and ordinary layouts remain unchanged', () => {
  assert.deepEqual(layout(1200, true, false), { canOpen: true, panelOpen: false, panelWidth: 0, mainWidth: 1200, rightInset: 0 });
  assert.deepEqual(layout(1200, false, true), { canOpen: false, panelOpen: false, panelWidth: 0, mainWidth: 1200, rightInset: 0 });
});
test('fit is based on measured content after the rail, not the window width', () => {
  assert.equal(layout(811, true, true).canOpen, false);
  assert.deepEqual(layout(812, true, true), { canOpen: true, panelOpen: true, panelWidth: 320, mainWidth: 480, rightInset: 0 });
  assert.equal(layout(812, true, true, 1).canOpen, false);
});
test('all fitted widths preserve the primary workspace, panel and safe edge', () => {
  for (const width of [832, 900, 1120, 1280, 1600, 2560]) {
    const result = layout(width, true, true, 20);
    assert.equal(result.panelOpen, true);
    assert.ok(result.mainWidth >= 480);
    assert.ok(result.panelWidth >= 320 && result.panelWidth <= 400);
    assert.equal(result.mainWidth + result.panelWidth + gap + result.rightInset, width);
  }
});
test('invalid geometry cannot open the panel', () => {
  for (const width of [NaN, Infinity, -1, 0]) assert.equal(layout(width, true, true).panelOpen, false);
});
