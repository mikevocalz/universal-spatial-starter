import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { semantic, swiftUIColors } from '@acme/theme';
import { BUSINESS_MODULES } from '../business/capabilities.ts';
import { NAV_REGISTRY, drawerSections, featureFlags, navigationFor, type NavContext, type NavEntry } from './registry.ts';
import { NAV_SYMBOLS } from './nav-symbols.ts';
import { nativeNavPalette, nativeNavTint, selectedNavId, toNativeNavItems, toNativeNavRecords, toNativeNavSections } from './native-nav.ts';

const context: NavContext = { app: 'mobile', flags: featureFlags({ production: false }), session: null, modules: BUSINESS_MODULES };
const entry = (patch: Partial<NavEntry> & Pick<NavEntry, 'id' | 'path'>): NavEntry => ({
  status: 'live', surfaces: ['rail'], label: patch.id, contentGlobal: patch.id, icon: 'Star', apps: ['mobile'], ...patch,
});

test('live registry entries map to native items with their label, short label and platform symbols', () => {
  const items = toNativeNavItems(navigationFor('drawer', context));
  const immersive = items.find((item) => item.id === 'labs-immersive');
  assert.deepEqual(immersive, { id: 'labs-immersive', label: 'Immersive', shortLabel: '3D', symbol: NAV_SYMBOLS.Navigation });
  const native = items.find((item) => item.id === 'labs-native');
  assert.deepEqual(native, { id: 'labs-native', label: 'Native', symbol: NAV_SYMBOLS.Box });
});

test('planned entries are dropped even when a host is handed the raw registry', () => {
  const rail = (NAV_REGISTRY as readonly NavEntry[]).filter((item) => item.surfaces.includes('rail'));
  assert.ok(rail.length > 0);
  assert.equal(toNativeNavItems(rail).length, rail.length, 'the live rail entries all map');
  assert.deepEqual(toNativeNavItems(rail.map((item) => ({ ...item, status: 'planned' }))), []);
  const mixed = [entry({ id: 'shop', path: '/shop', status: 'planned' }), entry({ id: 'spaces', path: '/spaces' })];
  assert.deepEqual(toNativeNavItems(mixed).map((item) => item.id), ['spaces']);
});

test('drawer sections keep registry order and drop groups with no live item', () => {
  const sections = toNativeNavSections(drawerSections(context));
  assert.deepEqual(sections.map((section) => section.id), ['customer', 'labs']);
  assert.deepEqual(sections[0]?.items.map((item) => item.id), ['account', 'inbox']);
  assert.deepEqual(sections[1]?.items.map((item) => item.id), ['labs-showcase', 'labs-native', 'labs-hybrid', 'labs-game', 'labs-immersive']);
  const planned = { id: 'shopping' as const, label: 'Shopping services', entries: [entry({ id: 'wishlist', path: '/wishlist', status: 'planned' })] };
  assert.deepEqual(toNativeNavSections([planned]), []);
});

test('a live nav entry without an icon, or with one NAV_SYMBOLS lacks, is a registry bug and throws', () => {
  assert.throws(() => toNativeNavItems([entry({ id: 'bare', path: '/bare', icon: undefined })]), /no symbol/);
  assert.throws(() => toNativeNavItems([entry({ id: 'odd', path: '/odd', icon: 'Rocket' })]), /no symbol for icon "Rocket"/);
});

test('badges attach by id, ignore zero and fractional junk, and get a spoken form', () => {
  const items = toNativeNavItems([
    entry({ id: 'inbox', path: '/inbox', icon: 'MessageCircle' }),
    entry({ id: 'bag', path: '/bag', icon: 'ShoppingBag', shortLabel: 'Bag' }),
    entry({ id: 'shop', path: '/shop' }),
  ]);
  const records = toNativeNavRecords(items, { inbox: 3, bag: 2.7, shop: 0 }, (count) => `${count} new`);
  assert.deepEqual(records, [
    { id: 'inbox', label: 'inbox', shortLabel: 'inbox', symbol: 'chat_bubble', badgeCount: 3, badgeDescription: '3 new' },
    { id: 'bag', label: 'bag', shortLabel: 'Bag', symbol: 'shopping_bag', badgeCount: 2, badgeDescription: '2 new' },
    { id: 'shop', label: 'shop', shortLabel: 'shop', symbol: 'star', badgeCount: 0, badgeDescription: '' },
  ]);
});

test('the selected id is the longest route that contains the pathname', () => {
  const items = [
    { id: 'home', path: '/' },
    { id: 'shop', path: '/shop' },
    { id: 'shop-sale', path: '/shop/sale' },
    { id: 'shopping', path: '/shopping' },
  ];
  assert.equal(selectedNavId(items, '/'), 'home');
  assert.equal(selectedNavId(items, '/shop'), 'shop');
  assert.equal(selectedNavId(items, '/shop/chairs'), 'shop');
  assert.equal(selectedNavId(items, '/shop/sale/rugs'), 'shop-sale');
  assert.equal(selectedNavId(items, '/shopping'), 'shopping');
  assert.equal(selectedNavId(items, '/elsewhere'), null);
});

test('the palette reads the ATELIER semantic tokens for the scheme', () => {
  for (const scheme of ['light', 'dark'] as const) {
    const palette = nativeNavPalette(scheme);
    assert.deepEqual(palette, {
      surface: semantic['surface-raised'][scheme],
      onSurface: semantic.text[scheme],
      onSurfaceVariant: semantic['text-muted'][scheme],
      indicator: semantic['surface-sunken'][scheme],
      onIndicator: semantic.accent[scheme],
      primary: semantic.cta[scheme],
      onPrimary: semantic['on-cta'][scheme],
      outline: semantic.border[scheme],
      badge: semantic.danger[scheme],
      onBadge: semantic['on-danger'][scheme],
    });
  }
  assert.notEqual(nativeNavPalette('light').surface, nativeNavPalette('dark').surface);
});

test('the Apple rail tint is the SwiftUI tint role, the accent token', () => {
  for (const scheme of ['light', 'dark'] as const) {
    assert.equal(nativeNavTint(scheme), semantic.accent[scheme]);
    assert.equal(`${nativeNavTint(scheme).toUpperCase()}FF`, swiftUIColors(scheme).tint);
  }
});

// The Android host draws Material Symbols from vector drawables, looked up in
// Kotlin by the `md` names in NAV_SYMBOLS. Every symbol a nav surface can show
// needs a row there and both drawables.
const MODULE = new URL('../../../apps/mobile/modules/atelier-navigation/android/src/main/', import.meta.url);

test('every NAV_SYMBOLS Material Symbol has a Kotlin row and both drawables, and every registry nav icon is in NAV_SYMBOLS', () => {
  const kotlin = readFileSync(new URL('java/dev/spatialstarter/ateliernavigation/MaterialSymbol.kt', MODULE), 'utf8');
  const rows = [...kotlin.matchAll(/^\s+[A-Z][A-Z0-9_]*\("(\w+)", R\.drawable\.(\w+), R\.drawable\.(\w+)\)/gm)];
  const keys = new Map(rows.map(([, key = '', outlined = '', filled = '']) => [key, [outlined, filled]]));
  const drawables = new Set(readdirSync(new URL('res/drawable/', MODULE)).map((file) => file.replace(/\.xml$/, '')));

  const icons = new Set(NAV_REGISTRY.flatMap((item) => (item.surfaces.some((surface) => surface !== 'stack') && 'icon' in item ? [item.icon] : [])));
  assert.ok(icons.size > 20);
  for (const icon of icons) assert.ok(Object.hasOwn(NAV_SYMBOLS, icon), `registry icon "${icon}" has no NAV_SYMBOLS row`);

  const { Menu, ...destinations } = NAV_SYMBOLS;
  for (const [name, { md }] of Object.entries(destinations)) {
    const pair = keys.get(md);
    assert.ok(pair, `NAV_SYMBOLS.${name} (${md}) has no MaterialSymbol row`);
    for (const drawable of pair) assert.ok(drawables.has(drawable), `missing res/drawable/${drawable}.xml`);
  }
  assert.equal(Menu.md, 'menu');
  for (const drawable of ['atelier_symbol_menu', 'atelier_symbol_menu_open']) assert.ok(drawables.has(drawable));
});
