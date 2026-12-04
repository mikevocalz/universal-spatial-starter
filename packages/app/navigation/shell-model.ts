/**
 * What the shell shows, decided in one place for every platform. The native
 * tabs layout, Expo drawer and native rail read the registry and platform
 * placement. The public website has a separate header and footer model.
 */
import type { AdaptiveNavigationPlacement } from '@acme/ui/adaptive-navigation';
import { navigationCopy } from '../copy/navigation.ts';
import { NAV_SYMBOLS, isNavSymbolName } from './nav-symbols.ts';
import type { NativeNavItem, NativeNavSection } from './native-nav.types.ts';
import {
  NAV_REGISTRY,
  drawerSections,
  navigationFor,
  type DrawerSection,
  type NavContext,
  type NavEntry,
} from './registry.ts';

export interface ShellModel {
  /** NativeTabs triggers. */
  readonly tabs: readonly NavEntry[];
  /** Rail destinations, in the same order as tabs. */
  readonly rail: readonly NavEntry[];
  /** Header actions: search and notifications (when signed in). */
  readonly actions: readonly NavEntry[];
  /** Drawer groups, empty ones removed. */
  readonly drawer: readonly DrawerSection[];
}

export function shellModel(context: NavContext, registry: readonly NavEntry[] = NAV_REGISTRY): ShellModel {
  return {
    tabs: navigationFor('tab', context, registry),
    rail: navigationFor('rail', context, registry),
    actions: navigationFor('action', context, registry),
    drawer: drawerSections(context, registry),
  };
}

export type ShellPlatform = 'native' | 'web';

export interface ShellSurfaces {
  /** NativeTabs' bar on native. The public website never draws this surface. */
  readonly tabBar: boolean;
  readonly rail: boolean;
  /** Where the menu button goes; `null` when there is no drawer to open. */
  readonly menu: 'header' | 'rail' | null;
}

/**
 * Applies the placement to what this platform can host. Native shows a rail
 * only through a platform host (`hasNativeHost`); until one is installed it
 * keeps native tabs, except spatial mode's shared left menu rail. Expo Router's drawer remains
 * available even without a custom rail. The tab bar and the rail are never
 * both true.
 */
export function shellSurfaces({
  placement,
  platform,
  hasNativeHost,
  hasDrawerEntries,
}: {
  placement: Pick<AdaptiveNavigationPlacement, 'rail' | 'menuInRail'> & Partial<Pick<AdaptiveNavigationPlacement, 'kind'>>;
  platform: ShellPlatform;
  hasNativeHost: boolean;
  hasDrawerEntries: boolean;
}): ShellSurfaces {
  if (platform === 'web') return { tabBar: false, rail: false, menu: hasDrawerEntries ? 'header' : null };
  const spatial = placement.kind === 'spatial-menu-rail';
  const canOpenDrawer = hasDrawerEntries || spatial;
  const rail = placement.rail && (hasNativeHost || spatial);
  return {
    tabBar: !rail,
    rail,
    menu: !canOpenDrawer ? null : rail && placement.menuInRail ? 'rail' : 'header',
  };
}

/**
 * The entry the current path belongs to: an exact match, else the longest
 * entry path that prefixes it (`/spaces/12` selects Spaces). `/` only matches
 * itself. Dynamic segments match any one segment.
 */
export function selectedEntryId(pathname: string, entries: readonly NavEntry[]): string | null {
  const parts = trimmed(pathname).split('/');
  let best: NavEntry | null = null;
  let bestLength = -1;
  for (const entry of entries) {
    const pattern = trimmed(entry.path).split('/');
    if (entry.path === '/' ? pathname !== '/' : pattern.length > parts.length) continue;
    const matches = pattern.every((segment, i) => (segment.startsWith('[') ? parts[i] !== undefined && parts[i] !== '' : segment === parts[i]));
    if (matches && pattern.length > bestLength) {
      best = entry;
      bestLength = pattern.length;
    }
  }
  return best?.id ?? null;
}

const trimmed = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path);

function toNativeItem(entry: NavEntry): NativeNavItem {
  if (!isNavSymbolName(entry.icon)) throw new Error(`${entry.id}: icon ${entry.icon} has no entry in NAV_SYMBOLS`);
  return {
    id: entry.id,
    label: entry.label,
    ...(entry.shortLabel ? { shortLabel: entry.shortLabel } : {}),
    symbol: NAV_SYMBOLS[entry.icon],
  };
}

/** The registry half of `NativeNavProps`, for the platform hosts. */
export function nativeNavModel(model: ShellModel): { items: readonly NativeNavItem[]; drawerSections: readonly NativeNavSection[] } {
  return {
    items: model.rail.map(toNativeItem),
    drawerSections: model.drawer.map((section) => ({ id: section.id, label: section.label, items: section.entries.map(toNativeItem) })),
  };
}

/** Positive counts by configured entry ID, independent of the buyer's route names. */
export function navigationBadges(
  entries: readonly NavEntry[],
  values: Readonly<Partial<Record<NonNullable<NavEntry['badge']>, number>>>,
): Readonly<Partial<Record<string, number>>> {
  const badges: Partial<Record<string, number>> = Object.create(null);
  for (const { id, badge } of entries) {
    if (!badge) continue;
    const count = values[badge];
    if (typeof count === 'number' && Number.isFinite(count) && count >= 1) badges[id] = Math.floor(count);
  }
  return badges;
}

/** Spatial has no visible primary tab/rail destinations: expose those through
 * the same Expo Router menu, without duplicating any secondary destination.
 */
export function storefrontMenuSections(model: ShellModel, spatial: boolean): readonly { id: string; label: string; entries: readonly NavEntry[] }[] {
  if (!spatial) return model.drawer;
  const primaryIds = new Set(model.tabs.map(entry => entry.id));
  return [
    { id: 'primary', label: navigationCopy.primaryNav, entries: model.tabs },
    ...model.drawer.map(section => ({ ...section, entries: section.entries.filter(entry => !primaryIds.has(entry.id)) })).filter(section => section.entries.length > 0),
  ];
}
