/**
 * The contract between the shared shell and the platform navigation hosts:
 * the Compose rail and Material 3 modal drawer on Android (W2a) and the
 * SwiftUI rail and leading panel on Apple (W2b). The shell builds these props
 * from the navigation registry and the placement policy; a host renders them
 * and reports presses back. Hosts own no navigation state: selection follows
 * the router, and the drawer's open state lives in the shell's store.
 *
 * How a host plugs in: `NativeNavigation.android.tsx` and
 * `NativeNavigation.ios.tsx` beside this file export `nativeNavigation`, a
 * `NativeNavigationHost`. The default `NativeNavigation.tsx` exports `null`;
 * the shell then keeps the native tab bar on every layout and shows no menu
 * button, because there is no native drawer for it to open.
 *
 * Imports types only, so Node's test runner can load it.
 */
import type { ComponentType } from 'react';
import type { DrawerGroup, NavEntryId } from './registry';
import type { NavSymbol } from './nav-symbols';

export interface NativeNavItem {
  readonly id: NavEntryId;
  /** Full label: rail item, drawer row, accessibility name. */
  readonly label: string;
  /** Shorter label for a narrow rail; falls back to `label`. */
  readonly shortLabel?: string;
  /** SF Symbol and Material Symbols names for the item's icon. */
  readonly symbol: NavSymbol;
}

export interface NativeNavSection {
  readonly id: DrawerGroup;
  /** Section heading in the drawer. */
  readonly label: string;
  readonly items: readonly NativeNavItem[];
}

export interface NativeNavProps {
  /** Rail destinations in registry order: Shop, Spaces, Showroom, Inbox, Account. */
  readonly items: readonly NativeNavItem[];
  /** Drawer contents in group order; empty groups are already removed. */
  readonly drawerSections: readonly NativeNavSection[];
  /** The rail or drawer entry the current route belongs to; `null` on a route no surface lists. */
  readonly selectedId: NavEntryId | null;
  /** Badge counts by entry id. A missing id or 0 shows no badge. */
  readonly badges: Readonly<Partial<Record<NavEntryId, number>>>;
  /** True while the drawer is open. The host opens and closes its drawer to match. */
  readonly menuOpen: boolean;
  /**
   * False on compact phones, where NativeTabs is the primary navigation: the
   * host renders the drawer only, and no rail.
   */
  readonly rail: boolean;
  /**
   * True on native foldables (PR #19): the menu button is the rail's last item,
   * `RAIL_SPACING.menuBottom` above the bottom inset. False on tablets and
   * headsets, whose menu button is in the screen header.
   */
  readonly menuInRail: boolean;
  /** Extra-large windows: labels beside icons instead of under them. */
  readonly expanded: boolean;
  /** Width of a hardware control column the rail must sit inside (Apple), else 0. */
  readonly hardwareWidth: number;
  /** A rail item or drawer row was pressed. The shell navigates and closes the drawer. */
  readonly onSelect: (id: NavEntryId) => void;
  /** The menu button in the rail was pressed. */
  readonly onMenuPress: () => void;
  /** The drawer was dismissed by its scrim, a swipe, Escape or system back. */
  readonly onDrawerClose: () => void;
}

/**
 * Rail spacing from the navigation spec, in dp on Android, pt on Apple and CSS
 * px on web, measured inside the safe area. Hosts read these instead of
 * restating the numbers.
 */
export const RAIL_SPACING = {
  /** Space above the first item (PR #19's `pt-5`). */
  top: 20,
  /** Bottom inset to the bottom edge of the menu button. */
  menuBottom: 20,
  /** The bottom-aligned primary group ends this far above the menu button. */
  primaryGroupGap: 40,
} as const;

/** What a platform host exports as `nativeNavigation`. */
export interface NativeNavigationHost {
  /** Renders the rail (when `rail`) and the left drawer. Placed on the physical right edge by the shell. */
  readonly Navigation: ComponentType<NativeNavProps>;
}
