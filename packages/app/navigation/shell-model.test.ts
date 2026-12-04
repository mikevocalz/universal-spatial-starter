import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveAdaptiveNavigationPlacement, type ResolveAdaptiveNavigationPlacementInput } from '@acme/ui/adaptive-navigation';
import { windowSizeClassForWidth } from '../../ui/adaptive-panes/constants.ts';
import { NAV_SYMBOLS } from './nav-symbols.ts';
import { RAIL_SPACING } from './native-nav.types.ts';
import { NAV_REGISTRY, featureFlags, type NavContext, type NavEntry } from './registry.ts';
import { nativeNavModel, selectedEntryId, shellModel, shellSurfaces, storefrontMenuSections, type ShellPlatform } from './shell-model.ts';

const dev: NavContext = { app: 'mobile', flags: featureFlags({ production: false }), session: null };
const ids = (entries: readonly { id: string }[]) => entries.map((entry) => entry.id);
const PRIMARY = ['home', 'shop', 'spaces', 'wishlist', 'bag'];

test('the registry feeds every surface: tabs, rail, actions and drawer', () => {
  for (const app of ['mobile', 'web'] as const) {
    for (const production of [false, true]) {
      for (const session of [null, { roles: ['customer'] as const }]) {
        const model = shellModel({ app, flags: featureFlags({ production }), session });
        assert.deepEqual(ids(model.tabs), PRIMARY);
        assert.deepEqual(ids(model.rail), ids(model.tabs), 'rail and tabs list the same destinations');
        assert.deepEqual(ids(model.actions), ['search']);
        const drawerIds = model.drawer.flatMap((section) => ids(section.entries));
        const services = session ? ['orders', 'order-tracking', 'returns', 'consultations', 'account', 'inbox'] : ['account', 'inbox'];
        assert.deepEqual(drawerIds, production ? services : [...services, 'labs-showcase', 'labs-native', 'labs-hybrid', 'labs-game', 'labs-immersive', ...(app === 'web' ? ['labs-web-showcase'] : [])]);
        for (const id of drawerIds) assert.ok(!PRIMARY.includes(id), `the drawer repeats ${id}`);
      }
    }
  }
});

test('a registry edit reaches every surface with no shell change', () => {
  const retitled = NAV_REGISTRY.map((entry): NavEntry => (entry.id === 'spaces' ? { ...entry, label: 'Gallery' } : entry));
  const reordered = [...retitled.filter((entry) => entry.id === 'bag'), ...retitled.filter((entry) => entry.id !== 'bag')];
  const model = shellModel(dev, reordered);
  assert.deepEqual(ids(model.tabs), ['bag', 'home', 'shop', 'spaces', 'wishlist']);
  assert.equal(model.rail.find((entry) => entry.id === 'spaces')?.label, 'Gallery');
  const native = nativeNavModel(model);
  assert.deepEqual(ids(native.items), ids(model.rail));
  assert.equal(native.items.find((item) => item.id === 'spaces')?.label, 'Gallery');
});

test('native hosts get symbols for every rail and drawer item', () => {
  const native = nativeNavModel(shellModel(dev));
  assert.deepEqual(native.items.map((item) => item.symbol), [NAV_SYMBOLS.Home, NAV_SYMBOLS.Sofa, NAV_SYMBOLS.LayoutGrid, NAV_SYMBOLS.Heart, NAV_SYMBOLS.ShoppingBag]);
  assert.deepEqual(native.drawerSections.map((section) => section.id), ['customer', 'labs']);
  for (const entry of NAV_REGISTRY as readonly NavEntry[]) {
    if (entry.surfaces.some((surface) => surface !== 'stack')) assert.ok(entry.icon && entry.icon in NAV_SYMBOLS, `${entry.id}: ${entry.icon} has no platform symbol`);
  }
});

const base: ResolveAdaptiveNavigationPlacementInput = { platform: 'android', sizeClass: 'compact', heightDp: 800, folds: [], isRTL: false };
const fixture = (width: number, patch: Partial<ResolveAdaptiveNavigationPlacementInput>) =>
  resolveAdaptiveNavigationPlacement({ ...base, sizeClass: windowSizeClassForWidth(width), ...patch });

const FIXTURES: [string, ShellPlatform, ReturnType<typeof fixture>][] = [
  ['phone', 'native', fixture(390, { platform: 'ios', isTablet: false })],
  ['phone landscape', 'native', fixture(844, { platform: 'ios', isTablet: false, heightDp: 390 })],
  ['foldable folded', 'native', fixture(360, { isFoldable: true, isTablet: false })],
  ['foldable open', 'native', fixture(841, { isFoldable: true, isTablet: false })],
  ['tablet', 'native', fixture(1024, { platform: 'ios', isTablet: true })],
  ['tablet split-screen', 'native', fixture(320, { platform: 'ios', isTablet: true })],
  ['headset', 'native', fixture(1280, { isHeadset: true, isTablet: false })],
  ['web 320', 'web', fixture(320, { platform: 'other' })],
  ['web 768', 'web', fixture(768, { platform: 'other' })],
  ['web 1440', 'web', fixture(1440, { platform: 'other' })],
];

test('the tab bar and the rail are never on screen together', () => {
  for (const [name, platform, placement] of FIXTURES) {
    for (const hasNativeHost of [false, true]) {
      for (const hasDrawerEntries of [false, true]) {
        const surfaces = shellSurfaces({ placement, platform, hasNativeHost, hasDrawerEntries });
        if (platform === 'web') assert.deepEqual(surfaces, { tabBar: false, rail: false, menu: hasDrawerEntries ? 'header' : null });
        else assert.notEqual(surfaces.tabBar, surfaces.rail, `${name}: exactly one primary surface`);
        if (surfaces.menu === 'rail') assert.ok(surfaces.rail, `${name}: menu in a rail that is not shown`);
      }
    }
  }
});

test('surfaces per fixture, with the platform hosts installed', () => {
  const expected: Record<string, { tabBar: boolean; menu: 'header' | 'rail' }> = {
    phone: { tabBar: true, menu: 'header' },
    'phone landscape': { tabBar: true, menu: 'header' },
    'foldable folded': { tabBar: false, menu: 'rail' },
    'foldable open': { tabBar: false, menu: 'rail' },
    tablet: { tabBar: false, menu: 'rail' },
    'tablet split-screen': { tabBar: false, menu: 'rail' },
    headset: { tabBar: false, menu: 'rail' },
    'web 320': { tabBar: false, menu: 'header' },
    'web 768': { tabBar: false, menu: 'header' },
    'web 1440': { tabBar: false, menu: 'header' },
  };
  for (const [name, platform, placement] of FIXTURES) {
    const { tabBar, menu } = shellSurfaces({ placement, platform, hasNativeHost: true, hasDrawerEntries: true });
    assert.deepEqual({ tabBar, menu }, expected[name], name);
  }
});

test('without a native rail host, native keeps tabs and the Expo drawer header trigger', () => {
  for (const [name, platform, placement] of FIXTURES.filter(([, platform]) => platform === 'native')) {
    const spatial = placement.kind === 'spatial-menu-rail';
    assert.deepEqual(shellSurfaces({ placement, platform, hasNativeHost: false, hasDrawerEntries: true }), { tabBar: !spatial, rail: spatial, menu: spatial ? 'rail' : 'header' }, name);
  }
});

test('with nothing in the drawer there is no menu button', () => {
  for (const [name, platform, placement] of FIXTURES) {
    assert.equal(shellSurfaces({ placement, platform, hasNativeHost: true, hasDrawerEntries: false }).menu, platform === 'native' && placement.kind === 'spatial-menu-rail' ? 'rail' : null, name);
  }
});

test('the selected destination follows the path, nested routes included', () => {
  const entries = NAV_REGISTRY as readonly NavEntry[];
  assert.equal(selectedEntryId('/shop', entries), 'shop');
  assert.equal(selectedEntryId('/shop/', entries), 'shop');
  assert.equal(selectedEntryId('/spaces/12', entries), 'spaces-detail');
  const primary = entries.filter((entry) => entry.surfaces.includes('rail'));
  assert.equal(selectedEntryId('/spaces/12', primary), 'spaces');
  assert.equal(selectedEntryId('/inbox/thread-4', primary), null);
  const drawer = entries.filter((entry) => entry.surfaces.includes('drawer'));
  assert.equal(selectedEntryId('/inbox/thread-4', drawer), 'inbox');
  assert.equal(selectedEntryId('/account/sign-in', drawer), 'account');
  assert.equal(selectedEntryId('/home', primary), 'home');
  assert.equal(selectedEntryId('/', entries), 'labs-showcase');
  assert.equal(selectedEntryId('/', primary), null);
  assert.equal(selectedEntryId('/shopping', primary), null);
  assert.equal(selectedEntryId('/track', entries), 'order-tracking');
});

test('rail spacing is the navigation spec', () => {
  assert.deepEqual(RAIL_SPACING, { top: 20, menuBottom: 20, primaryGroupGap: 40 });
});

test('spatial menu includes all five primary destinations once, preserving authorized secondary sections', () => {
  for (const session of [null, { roles: ['customer'] as const }]) {
    const model = shellModel({ ...dev, session });
    assert.deepEqual(storefrontMenuSections(model, false), model.drawer);
    const sections = storefrontMenuSections(model, true);
    assert.deepEqual(ids(sections[0]!.entries), PRIMARY);
    assert.deepEqual(sections.slice(1), model.drawer);
    const destinations = sections.flatMap(section => ids(section.entries));
    assert.equal(new Set(destinations).size, destinations.length);
  }
});
