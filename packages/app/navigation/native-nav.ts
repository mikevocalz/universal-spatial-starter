/**
 * Registry entries to the `NativeNavProps` pieces every platform host reads,
 * plus the Android host's per-item records and palette. Pure, so `node --test`
 * covers it.
 */
import { MATERIAL_ROLES, SWIFTUI_COLORS, roleHex } from '@acme/theme';
import { NAV_SYMBOLS, isNavSymbolName } from './nav-symbols.ts';
import type { DrawerSection, NavEntry, NavEntryId } from './registry.ts';
import type { NativeNavItem, NativeNavProps, NativeNavSection } from './native-nav.types.ts';

/**
 * Live entries only, in registry order. `navigationFor` already filters by
 * status; this checks again so a host handed a raw list never links to a
 * screen that is not built. An entry whose icon has no `NAV_SYMBOLS` row is a
 * registry bug and throws.
 */
export function toNativeNavItems(entries: readonly NavEntry[]): NativeNavItem[] {
  return entries
    .filter((entry) => entry.status === 'live')
    .map((entry) => {
      if (!isNavSymbolName(entry.icon)) throw new Error(`Navigation entry "${entry.id}" has no symbol for icon "${entry.icon ?? ''}"`);
      const item: NativeNavItem = { id: entry.id as NavEntryId, label: entry.label, symbol: NAV_SYMBOLS[entry.icon] };
      return entry.shortLabel ? { ...item, shortLabel: entry.shortLabel } : item;
    });
}

/** Drawer groups with their live items; a group left empty is dropped. */
export function toNativeNavSections(sections: readonly DrawerSection[]): NativeNavSection[] {
  return sections
    .map((section) => ({ id: section.id, label: section.label, items: toNativeNavItems(section.entries) }))
    .filter((section) => section.items.length > 0);
}

/** The id of the entry whose route contains `pathname`, longest match first. */
export function selectedNavId(entries: readonly Pick<NavEntry, 'id' | 'path'>[], pathname: string): NavEntryId | null {
  const matches = entries.filter((entry) => (entry.path === '/' ? pathname === '/' : pathname === entry.path || pathname.startsWith(`${entry.path}/`)));
  matches.sort((a, b) => b.path.length - a.path.length);
  return (matches[0]?.id as NavEntryId | undefined) ?? null;
}

/** What the Android host sends per item: the item with its Material Symbol name, its badge and the badge's spoken form. */
export interface NativeNavItemRecord {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly symbol: string;
  readonly badgeCount: number;
  readonly badgeDescription: string;
}

export function toNativeNavRecords(
  items: readonly NativeNavItem[],
  badges: NativeNavProps['badges'],
  describeBadge: (count: number) => string,
): NativeNavItemRecord[] {
  return items.map(({ id, label, shortLabel, symbol }) => {
    const count = Math.max(0, Math.trunc(badges[id] ?? 0));
    return { id, label, shortLabel: shortLabel ?? label, symbol: symbol.md, badgeCount: count, badgeDescription: count > 0 ? describeBadge(count) : '' };
  });
}

/** ATELIER colours for the navigation chrome, one scheme at a time. */
export interface NativeNavPalette {
  readonly surface: string;
  readonly onSurface: string;
  readonly onSurfaceVariant: string;
  readonly indicator: string;
  readonly onIndicator: string;
  readonly primary: string;
  readonly onPrimary: string;
  readonly outline: string;
  readonly badge: string;
  readonly onBadge: string;
}

/**
 * The rail and drawer read the Material roles the Kotlin host overrides
 * (ColorScheme+withAtelierPalette.kt), each from MATERIAL_ROLES.
 */
export function nativeNavPalette(scheme: 'light' | 'dark'): NativeNavPalette {
  const role = (r: keyof typeof MATERIAL_ROLES) => roleHex(MATERIAL_ROLES[r], scheme);
  return {
    surface: role('surface'),
    onSurface: role('onSurface'),
    onSurfaceVariant: role('onSurfaceVariant'),
    indicator: role('secondaryContainer'),
    onIndicator: role('onSecondaryContainer'),
    primary: role('primary'),
    onPrimary: role('onPrimary'),
    outline: role('outlineVariant'),
    badge: role('error'),
    onBadge: role('onError'),
  };
}

/**
 * The Apple rail and drawer's selection colour: the SwiftUI `tint` role, the
 * same `<Host seedColor>` every kit control on Apple reads (KitHost.ios.tsx).
 * RailItemButton.swift and DrawerRow.swift draw the selected label in it and
 * the selected well at 16% of it; docs/design/CONTRAST.md measures that pair
 * ("tint on selected rail well"). The Android host reads `nativeNavPalette`.
 */
export function nativeNavTint(scheme: 'light' | 'dark'): string {
  return roleHex(SWIFTUI_COLORS.tint, scheme);
}
