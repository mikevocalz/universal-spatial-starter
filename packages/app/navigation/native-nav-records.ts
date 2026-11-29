/**
 * Turns the shared `NativeNavProps` into the plain records the SwiftUI rail
 * and drawer views decode (`NavItemRecord`, `DrawerSectionRecord` in
 * apps/mobile/modules/native-navigation/ios/Records), and native events back
 * into registry ids. NativeRail.ios.tsx and NativeDrawer.ios.tsx are thin
 * wrappers over these functions, so `node --test` covers what they send.
 *
 * Imports types and constants only, so Node's test runner can load it.
 */
import type { NavEntryId } from './registry.ts';
import { RAIL_SPACING, type NativeNavItem, type NativeNavProps, type NativeNavSection } from './native-nav.types.ts';

export interface NativeNavItemRecord {
  readonly id: NavEntryId;
  readonly label: string;
  readonly shortLabel?: string;
  /** SF Symbol name. */
  readonly systemImage: string;
}

export interface NativeDrawerSectionRecord {
  readonly id: string;
  readonly label: string;
  readonly items: readonly NativeNavItemRecord[];
}

/** VoiceOver and visible copy the native views need; strings never live in Swift. */
export const NATIVE_NAV_COPY = {
  navigationLabel: 'Main navigation',
  menuLabel: 'Open navigation menu',
  drawerTitle: 'Menu',
  closeLabel: 'Close navigation menu',
  /** Spoken after a badge count: "3 new". */
  badgeNoun: 'new',
} as const;

export function navItemRecord({ id, label, shortLabel, symbol }: NativeNavItem): NativeNavItemRecord {
  return shortLabel ? { id, label, shortLabel, systemImage: symbol.sf } : { id, label, systemImage: symbol.sf };
}

export function drawerSectionRecords(sections: readonly NativeNavSection[]): readonly NativeDrawerSectionRecord[] {
  return sections.map(({ id, label, items }) => ({ id, label, items: items.map(navItemRecord) }));
}

/** Whole positive counts only; Swift decodes the map as `[String: Int]`. */
export function badgeRecord(badges: NativeNavProps['badges']): Readonly<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const [id, count] of Object.entries(badges)) {
    if (typeof count === 'number' && Number.isFinite(count) && count >= 1) counts[id] = Math.floor(count);
  }
  return counts;
}

export interface NativeSelectEvent {
  readonly nativeEvent: { readonly id: string };
}

/**
 * Resolves a native press to the registry id it names. Ids the host was not
 * given are dropped rather than cast, so a stale native event cannot navigate
 * to an entry the current context hides.
 */
export function selectedId(event: NativeSelectEvent, known: readonly NativeNavItem[]): NavEntryId | null {
  return known.find((item) => item.id === event.nativeEvent.id)?.id ?? null;
}

/** `tint` is `nativeNavTint(scheme)`; RailProps.swift decodes it as a SwiftUI `Color`. */
export function railNativeProps(props: NativeNavProps, tint: string) {
  return {
    tint,
    items: props.items.map(navItemRecord),
    selectedId: props.selectedId,
    badges: badgeRecord(props.badges),
    badgeNoun: NATIVE_NAV_COPY.badgeNoun,
    showsMenu: props.menuInRail,
    menuOpen: props.menuOpen,
    menuLabel: NATIVE_NAV_COPY.menuLabel,
    navigationLabel: NATIVE_NAV_COPY.navigationLabel,
    expanded: props.expanded,
    hardwareWidth: props.hardwareWidth,
    spacingTop: RAIL_SPACING.top,
    spacingMenuBottom: RAIL_SPACING.menuBottom,
    spacingPrimaryGroupGap: RAIL_SPACING.primaryGroupGap,
    onItemSelect: (event: NativeSelectEvent) => {
      const id = selectedId(event, props.items);
      if (id) props.onSelect(id);
    },
    onMenuPress: () => props.onMenuPress(),
  };
}

/** `tint` is `nativeNavTint(scheme)`; DrawerProps.swift decodes it as a SwiftUI `Color`. */
export function drawerNativeProps(props: NativeNavProps, tint: string) {
  const rows = props.drawerSections.flatMap((section) => section.items);
  return {
    tint,
    sections: drawerSectionRecords(props.drawerSections),
    selectedId: props.selectedId,
    badges: badgeRecord(props.badges),
    badgeNoun: NATIVE_NAV_COPY.badgeNoun,
    isOpen: props.menuOpen,
    title: NATIVE_NAV_COPY.drawerTitle,
    closeLabel: NATIVE_NAV_COPY.closeLabel,
    onItemSelect: (event: NativeSelectEvent) => {
      const id = selectedId(event, rows);
      if (id) props.onSelect(id);
    },
    onClose: () => props.onDrawerClose(),
  };
}
