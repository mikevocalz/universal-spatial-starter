import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveAdaptiveNavigationPlacement, type AdaptiveNavigationPlacement, type ResolveAdaptiveNavigationPlacementInput } from './adaptive-navigation.ts';
import { breakpoints, widthClassMinDp } from '@acme/theme';
import { windowSizeClassForWidth } from './adaptive-panes/constants.ts';

const base: ResolveAdaptiveNavigationPlacementInput = {
  platform: 'android', sizeClass: 'compact', heightDp: 800, folds: [], isRTL: false,
};
const resolve = (patch: Partial<ResolveAdaptiveNavigationPlacementInput>) =>
  resolveAdaptiveNavigationPlacement({ ...base, ...patch });

test('ordinary native phones keep bottom tabs in portrait and wide landscape', () => {
  for (const platform of ['ios', 'android'] as const) {
    for (const sizeClass of ['compact', 'medium', 'expanded', 'large', 'extraLarge'] as const) {
      assert.equal(resolve({ platform, sizeClass, isTablet: false, heightDp: 420 }).position, 'bottom');
    }
  }
});

test('folded, unfolded and tabletop foldables retain a physical right rail including RTL', () => {
  for (const platform of ['ios', 'android'] as const) {
    for (const sizeClass of ['compact', 'medium', 'expanded', 'large', 'extraLarge'] as const) {
      for (const isRTL of [false, true]) {
        assert.equal(resolve({ platform, sizeClass, isFoldable: true, isTablet: false, isRTL, heightDp: 420 }).position, 'right');
      }
    }
  }
  assert.equal(resolve({ folds: [{ orientation: 'horizontal', state: 'halfOpened', posture: 'tabletop', separating: true, x: 0, y: 400, width: 900, height: 0 }] }).position, 'right');
});

test('tablets retain a right rail; headsets use the compact left menu rail', () => {
  assert.equal(resolve({ isTablet: true }).position, 'right');
  assert.equal(resolve({ isHeadset: true }).position, 'left');
});

test('Duo hardware column width is consumed on the right once', () => {
  const result = resolve({ platform: 'ios', hardwareEdge: { edge: 'right', width: 84 }, isRTL: true });
  assert.equal(result.kind, 'apple-hardware-rail');
  assert.equal(result.hardwareWidth, 84);
  assert.equal(result.expanded, false);
  const leftColumn = resolve({ platform: 'ios', hardwareEdge: { edge: 'left', width: 84 } });
  assert.equal(leftColumn.position, 'right');
  assert.equal(leftColumn.hardwareWidth, 0);
});

test('web: bottom tabs below the expanded class, the right rail from it, menu at the rail foot', () => {
  for (const isFoldable of [false, true]) {
    for (const sizeClass of ['compact', 'medium', 'expanded', 'large', 'extraLarge'] as const) {
      const result = resolve({ platform: 'other', sizeClass, isFoldable });
      const rail = sizeClass !== 'compact' && sizeClass !== 'medium';
      assert.equal(result.rail, rail, sizeClass);
      assert.equal(result.position, rail ? 'right' : 'bottom');
      assert.equal(result.menuInRail, rail);
      assert.equal(result.kind, rail ? 'rail-collapsed' : sizeClass === 'compact' ? 'bottom-compact' : 'bottom-medium');
      assert.equal(result.expanded, false);
    }
  }
});

test('native foldables and tablets put the menu at the rail foot; native phones keep it in the header; headsets use the left menu rail', () => {
  for (const sizeClass of ['compact', 'medium', 'expanded', 'large', 'extraLarge'] as const) {
    assert.equal(resolve({ sizeClass, isFoldable: true, isTablet: false }).menuInRail, true);
    assert.equal(resolve({ platform: 'ios', sizeClass, hardwareEdge: { edge: 'right', width: 84 } }).menuInRail, true);
    assert.equal(resolve({ sizeClass, isTablet: true }).menuInRail, true);
    assert.equal(resolve({ platform: 'ios', sizeClass, isTablet: true }).menuInRail, true);
    assert.equal(resolve({ platform: 'ios', sizeClass, isHeadset: true, isTablet: true }).menuInRail, true);
    assert.equal(resolve({ sizeClass, isTablet: false }).menuInRail, false);
  }
});

// Fixtures named in the W2 brief. Widths go through the same size-class
// resolver the live hooks use, so a fixture is a window, not a class name.
const at = (width: number, patch: Partial<ResolveAdaptiveNavigationPlacementInput>) =>
  resolve({ sizeClass: windowSizeClassForWidth(width), ...patch });

test('posture fixtures: folded, open, tablet, split-screen, web 320 and 1440', () => {
  const fixtures: [string, AdaptiveNavigationPlacement, Pick<AdaptiveNavigationPlacement, 'position' | 'menuInRail'>][] = [
    ['foldable folded cover (Android, 360 wide)', at(360, { isFoldable: true, isTablet: false }), { position: 'right', menuInRail: true }],
    ['foldable open (Android, 841 wide, vertical hinge)', at(841, { isFoldable: true, isTablet: false, folds: [{ orientation: 'vertical', state: 'flat', posture: 'book', separating: true, x: 420, y: 0, width: 0, height: 900 }] }), { position: 'right', menuInRail: true }],
    ['iPad full screen (1024 wide)', at(1024, { platform: 'ios', isTablet: true }), { position: 'right', menuInRail: true }],
    ['iPad split-screen third (320 wide)', at(320, { platform: 'ios', isTablet: true }), { position: 'right', menuInRail: true }],
    ['Android tablet split-screen half (600 wide)', at(600, { isTablet: true }), { position: 'right', menuInRail: true }],
    ['phone in split-screen (Android, 412 wide)', at(412, { isTablet: false }), { position: 'bottom', menuInRail: false }],
    ['web 320', at(320, { platform: 'other' }), { position: 'bottom', menuInRail: false }],
    ['web 1440', at(1440, { platform: 'other' }), { position: 'right', menuInRail: true }],
  ];
  for (const [name, result, expected] of fixtures) {
    assert.deepEqual({ position: result.position, menuInRail: result.menuInRail }, expected, name);
    assert.equal(result.rail, expected.position === 'right', name);
  }
});

test('web switches to the rail exactly at the expanded class boundary', () => {
  assert.equal(at(839, { platform: 'other' }).rail, false);
  assert.equal(at(840, { platform: 'other' }).rail, true);
});

test('the CSS expanded breakpoint the web shell uses is the policy threshold', () => {
  assert.equal(breakpoints.expanded, `${widthClassMinDp.expanded / 16}rem`);
});

test('verified iOS foldable system tabs own placement without a second rail or reserved app width', () => {
  for (const placement of ['right', 'bottom'] as const) {
    assert.deepEqual(resolve({
      platform: 'ios', isFoldable: true, isRTL: true, sizeClass: 'extraLarge',
      hardwareEdge: { edge: 'right', width: 84 },
      systemNativeTabs: { placement },
    }), {
      kind: 'apple-system-tabs', position: placement, rail: false, expanded: false,
      hardwareWidth: 0, menuInRail: false,
    });
  }
});

test('iOS foldable system hand-off is opt-in and requires foldable evidence', () => {
  const systemNativeTabs = { placement: 'bottom' } as const;
  assert.equal(resolve({ platform: 'ios', isFoldable: true }).kind, 'rail-collapsed');
  assert.equal(resolve({ platform: 'ios', isTablet: false, systemNativeTabs }).kind, 'bottom-compact');
  assert.equal(resolve({ platform: 'ios', isTablet: true, systemNativeTabs }).kind, 'rail-collapsed');
  assert.equal(resolve({ platform: 'ios', isHeadset: true, isFoldable: true, systemNativeTabs }).kind, 'spatial-menu-rail');
  assert.equal(resolve({ platform: 'android', isFoldable: true, systemNativeTabs }).kind, 'rail-collapsed');
  assert.equal(resolve({ platform: 'other', isFoldable: true, systemNativeTabs }).kind, 'bottom-compact');
  assert.equal(resolve({ platform: 'ios', hardwareEdge: { edge: 'right', width: 84 }, systemNativeTabs }).kind, 'apple-system-tabs');
});

test('spatial capability wins over screen width, tablet, fold and RTL', () => {
  for (const platform of ['ios', 'android'] as const)
    for (const sizeClass of ['compact', 'medium', 'expanded', 'large', 'extraLarge'] as const)
      for (const isRTL of [false, true])
        assert.deepEqual(resolve({ platform, sizeClass, isHeadset: true, isTablet: true, isFoldable: true, isRTL, systemNativeTabs: { placement: 'right' } }), {
          kind: 'spatial-menu-rail', position: 'left', rail: true, expanded: false, hardwareWidth: 0, menuInRail: true,
        });
});
