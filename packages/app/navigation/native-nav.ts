/**
 * Registry entries to native navigation items, shared by every platform's
 * rail and drawer host. Pure, so `node --test` covers it.
 */
import { semantic } from '@acme/theme';
import type { DrawerSection, NavEntry } from './registry.ts';
import type { NativeNavBadges, NativeNavItem, NativeNavSection } from './native-nav.types.ts';

/**
 * Live entries only, in registry order. `navigationFor` already filters by
 * status; this checks again so a host handed a raw list never links to a
 * screen that is not built.
 */
export function toNativeNavItems(entries: readonly NavEntry[]): NativeNavItem[] {
  return entries
    .filter((entry) => entry.status === 'live')
    .map((entry) => {
      if (!entry.icon) throw new Error(`Navigation entry "${entry.id}" has no icon`);
      return { id: entry.id, label: entry.label, shortLabel: entry.shortLabel ?? entry.label, icon: entry.icon, path: entry.path };
    });
}

/** Drawer groups with their live items; a group left empty is dropped. */
export function toNativeNavSections(sections: readonly DrawerSection[]): NativeNavSection[] {
  return sections
    .map((section) => ({ id: section.id, label: section.label, items: toNativeNavItems(section.entries) }))
    .filter((section) => section.items.length > 0);
}

/** The id of the item whose route contains `pathname`, longest match first. */
export function selectedNavId(items: readonly NativeNavItem[], pathname: string): string | null {
  const matches = items.filter((item) => (item.path === '/' ? pathname === '/' : pathname === item.path || pathname.startsWith(`${item.path}/`)));
  matches.sort((a, b) => b.path.length - a.path.length);
  return matches[0]?.id ?? null;
}

/** What a host receives per item: the item plus its badge and the badge's spoken form. */
export interface NativeNavItemRecord {
  readonly id: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: string;
  readonly badgeCount: number;
  readonly badgeDescription: string;
}

export function toNativeNavRecords(
  items: readonly NativeNavItem[],
  badges: NativeNavBadges,
  describeBadge: (count: number) => string,
): NativeNavItemRecord[] {
  return items.map(({ id, label, shortLabel, icon }) => {
    const count = Math.max(0, Math.trunc(badges[id] ?? 0));
    return { id, label, shortLabel, icon, badgeCount: count, badgeDescription: count > 0 ? describeBadge(count) : '' };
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

export function nativeNavPalette(scheme: 'light' | 'dark'): NativeNavPalette {
  return {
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
  };
}
