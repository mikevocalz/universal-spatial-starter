/**
 * The props contract every native navigation host implements: the Compose
 * rail and drawer on Android (W2a), the SwiftUI rail and leading panel on
 * Apple and the `<nav>` rail and panel on web (W2c). The shell renders the
 * same `NativeRail` and `NativeDrawer` on every platform and the platform file
 * picks the host.
 *
 * Props go in, events come out. The hosts keep no navigation state of their
 * own: the selected id, the badge counts and whether the menu is open live in
 * the shell's Zustand store, and the items come from the registry through
 * `toNativeNavItems` and `toNativeNavSections` in `./native-nav.ts`.
 *
 * Spacing (ADR 0003, master prompt v2 §1 "Navigation spec"), measured inside
 * the safe area in dp on Android, pt on Apple and CSS px on web:
 * - rail top padding `navChrome.railTop` (20), matching PR #19's `pt-5`;
 * - the menu item `navChrome.railMenuBottom` (20) above the bottom inset;
 * - the primary group, bottom-aligned, ending `navChrome.railMenuGap` (40)
 *   above the menu item.
 *
 * Layout the shell owes every host: the rail is the last child of a row and
 * sits on the physical right in both layout directions; the drawer wraps the
 * content column that is the rail's sibling. The rail reaches the window's
 * top, bottom and right edges and insets its own items, so the shell gives it
 * no safe-area padding.
 */
import type { ReactNode } from 'react';

/** One destination, already filtered by the registry for this context. */
export interface NativeNavItem {
  /** Registry id; `onSelect` hands it back. */
  readonly id: string;
  /** Full label: the expanded rail and the drawer show it, and screen readers read it. */
  readonly label: string;
  /** Collapsed-rail label: the registry's `shortLabel`, or `label` when it has none. */
  readonly shortLabel: string;
  /** Registry icon name (a lucide name); each host maps it to its own symbol set. */
  readonly icon: string;
  /** Route the shell navigates to when the item is selected. */
  readonly path: string;
}

/** A drawer group from `drawerSections`, with its items mapped. */
export interface NativeNavSection {
  readonly id: string;
  readonly label: string;
  readonly items: readonly NativeNavItem[];
}

/**
 * Counts keyed by item id: unread conversations on `inbox`, the bag count on
 * `bag`. A missing id or a count of 0 shows no badge.
 */
export type NativeNavBadges = Readonly<Record<string, number>>;

export interface NativeRailProps {
  /** Primary destinations, bottom-aligned: `navigationFor('rail', ...)`. */
  readonly items: readonly NativeNavItem[];
  /** Global actions (search, bag, notifications) under the top padding: `navigationFor('action', ...)`. */
  readonly actions: readonly NativeNavItem[];
  readonly selectedId: string | null;
  readonly badges: NativeNavBadges;
  /** `placement.menuInRail`: the menu button sits at the bottom of the rail. */
  readonly showMenu: boolean;
  /** Whether the drawer is open; the menu item reports it as expanded. */
  readonly menuOpen: boolean;
  /** `placement.expanded`: labels beside icons instead of under them. */
  readonly expanded: boolean;
  /** Accessible label of the menu item. */
  readonly menuLabel: string;
  readonly onSelect: (id: string) => void;
  readonly onMenuPress: () => void;
}

export interface NativeDrawerProps {
  /** `drawerSections(...)` mapped through `toNativeNavSections`. */
  readonly sections: readonly NativeNavSection[];
  readonly selectedId: string | null;
  readonly badges: NativeNavBadges;
  /** Heading above the sections. */
  readonly title: string;
  readonly menuOpen: boolean;
  /** Fires on selection before `onDrawerClose`; the shell navigates. */
  readonly onSelect: (id: string) => void;
  /** Scrim tap, swipe, back and selection all close the drawer through this. */
  readonly onDrawerClose: () => void;
  /**
   * The content the drawer opens over. The shell puts the rail beside this
   * subtree, never inside it, so the drawer and its scrim cannot cover the rail.
   */
  readonly children: ReactNode;
}
