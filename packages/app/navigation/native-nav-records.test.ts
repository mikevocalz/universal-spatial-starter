import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NAV_SYMBOLS } from './nav-symbols.ts';
import { RAIL_SPACING, type NativeNavProps } from './native-nav.types.ts';
import { nativeNavTint } from './native-nav.ts';
import {
  NATIVE_NAV_COPY,
  badgeRecord,
  drawerNativeProps,
  drawerSectionRecords,
  navItemRecord,
  railNativeProps,
  selectedId,
} from './native-nav-records.ts';

const shop = { id: 'shop', label: 'Shop', symbol: NAV_SYMBOLS.ShoppingBag } as const;
const inbox = { id: 'inbox', label: 'Inbox', symbol: NAV_SYMBOLS.MessageCircle } as const;
const returns = { id: 'returns', label: 'Returns and exchanges', shortLabel: 'Returns', symbol: NAV_SYMBOLS.Undo2 } as const;
const TINT = '#4A5A42';
const wishlist = { id: 'wishlist', label: 'Wishlist', symbol: NAV_SYMBOLS.Heart } as const;

interface Calls {
  selected: string[];
  menu: number;
  closed: number;
}

function props(overrides: Partial<NativeNavProps> = {}): { props: NativeNavProps; calls: Calls } {
  const calls: Calls = { selected: [], menu: 0, closed: 0 };
  return {
    calls,
    props: {
      items: [shop, inbox],
      drawerSections: [{ id: 'shopping', label: 'Shopping services', items: [wishlist, returns] }],
      selectedId: 'inbox',
      badges: { inbox: 3 },
      menuOpen: false,
      rail: true,
      menuInRail: true,
      expanded: false,
      hardwareWidth: 0,
      onSelect: (id) => calls.selected.push(id),
      onMenuPress: () => { calls.menu += 1; },
      onDrawerClose: () => { calls.closed += 1; },
      ...overrides,
    },
  };
}

test('items carry the SF Symbol, and a short label only when the registry sets one', () => {
  assert.deepEqual(navItemRecord(shop), { id: 'shop', label: 'Shop', systemImage: 'bag' });
  assert.deepEqual(navItemRecord(returns), { id: 'returns', label: 'Returns and exchanges', shortLabel: 'Returns', systemImage: 'arrow.uturn.backward' });
});

test('drawer sections keep their order, labels and rows', () => {
  assert.deepEqual(drawerSectionRecords(props().props.drawerSections), [
    {
      id: 'shopping',
      label: 'Shopping services',
      items: [
        { id: 'wishlist', label: 'Wishlist', systemImage: 'heart' },
        { id: 'returns', label: 'Returns and exchanges', shortLabel: 'Returns', systemImage: 'arrow.uturn.backward' },
      ],
    },
  ]);
});

test('badges keep whole positive counts only', () => {
  assert.deepEqual(badgeRecord({ inbox: 3, orders: 0, notifications: 2.7, bag: -1, wishlist: Number.NaN }), { inbox: 3, notifications: 2 });
  assert.deepEqual(badgeRecord({}), {});
});

test('a native press resolves to a known id and drops anything else', () => {
  assert.equal(selectedId({ nativeEvent: { id: 'inbox' } }, [shop, inbox]), 'inbox');
  assert.equal(selectedId({ nativeEvent: { id: 'settings' } }, [shop, inbox]), null);
});

test('the rail passes RAIL_SPACING, placement and copy to the native view', () => {
  const native = railNativeProps(props({ menuInRail: true, expanded: true, hardwareWidth: 72, menuOpen: true }).props, TINT);
  assert.equal(native.spacingTop, RAIL_SPACING.top);
  assert.equal(native.spacingMenuBottom, RAIL_SPACING.menuBottom);
  assert.equal(native.spacingPrimaryGroupGap, RAIL_SPACING.primaryGroupGap);
  assert.equal(native.showsMenu, true);
  assert.equal(native.expanded, true);
  assert.equal(native.hardwareWidth, 72);
  assert.equal(native.menuOpen, true);
  assert.equal(native.selectedId, 'inbox');
  assert.deepEqual(native.badges, { inbox: 3 });
  assert.equal(native.menuLabel, NATIVE_NAV_COPY.menuLabel);
  assert.equal(native.navigationLabel, NATIVE_NAV_COPY.navigationLabel);
  assert.deepEqual(native.items.map((item) => item.systemImage), ['bag', 'bubble.left']);
});

test('tablets keep the menu out of the rail (PR #19)', () => {
  assert.equal(railNativeProps(props({ menuInRail: false }).props, TINT).showsMenu, false);
});

test('rail events reach the shell callbacks', () => {
  const { props: shell, calls } = props();
  const native = railNativeProps(shell, TINT);
  native.onItemSelect({ nativeEvent: { id: 'shop' } });
  native.onItemSelect({ nativeEvent: { id: 'wishlist' } });
  native.onMenuPress();
  assert.deepEqual(calls.selected, ['shop']);
  assert.equal(calls.menu, 1);
});

test('the drawer follows menuOpen and reports selection and dismissal', () => {
  const { props: shell, calls } = props({ menuOpen: true });
  const native = drawerNativeProps(shell, TINT);
  assert.equal(native.isOpen, true);
  assert.equal(native.title, NATIVE_NAV_COPY.drawerTitle);
  assert.equal(native.closeLabel, NATIVE_NAV_COPY.closeLabel);
  native.onItemSelect({ nativeEvent: { id: 'returns' } });
  native.onItemSelect({ nativeEvent: { id: 'shop' } });
  native.onClose();
  assert.deepEqual(calls.selected, ['returns']);
  assert.equal(calls.closed, 1);
  assert.equal(drawerNativeProps(props({ menuOpen: false }).props, TINT).isOpen, false);
});

test('the rail and drawer carry the SwiftUI tint for the scheme', () => {
  const { props: shell } = props();
  for (const scheme of ['light', 'dark'] as const) {
    const tint = nativeNavTint(scheme);
    assert.equal(railNativeProps(shell, tint).tint, tint);
    assert.equal(drawerNativeProps(shell, tint).tint, tint);
  }
});
