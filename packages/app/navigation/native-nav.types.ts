/** Native hardware-aware rail host contract. Expo Router owns drawer state and gestures. */
import type { ComponentType } from 'react';
import type { DrawerGroup } from './registry';
import type { NavSymbol } from './nav-symbols';

export interface NativeNavItem {
  readonly id: string;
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
  /** Rail destinations in registry order. */
  readonly items: readonly NativeNavItem[];
  /** The rail or drawer entry the current route belongs to; `null` on a route no surface lists. */
  readonly selectedId: string | null;
  /** Badge counts by entry id. A missing id or 0 shows no badge. */
  readonly badges: Readonly<Partial<Record<string, number>>>;
  /** Read-only Expo Router drawer status for the rail menu glyph. */
  readonly menuOpen: boolean;
  /**
   * False on compact phones, where NativeTabs is the primary navigation: the
   * host renders no rail.
   */
  readonly rail: boolean;
  /**
   * True on application-managed foldable and tablet rails. The menu's
   * bottom edge is `RAIL_SPACING.menuBottom` above the bottom inset.
   */
  readonly menuInRail: boolean;
  /** Extra-large windows: labels beside icons instead of under them. */
  readonly expanded: boolean;
  /** Width of a hardware control column the rail must sit inside (Apple), else 0. */
  readonly hardwareWidth: number;
  /** A rail item was pressed. The shell navigates and closes the Expo drawer. */
  readonly onSelect: (id: string) => void;
  /** The menu button in the rail was pressed. */
  readonly onMenuPress: () => void;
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
  /** Renders only the rail (when `rail`). Placed on the physical right edge by the shell. */
  readonly Navigation: ComponentType<NativeNavProps>;
}
