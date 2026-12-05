'use client';

import { useSafeInsets } from '@acme/ui';
import { KitIconButton } from '@acme/ui/KitIconButton';
import { Home, Sofa, LayoutGrid, Heart, ShoppingBag, Menu, X, Compass, Star, Box, Layers, Gamepad2, Navigation, User, MessageCircle, Search, Bell, Package, Truck, Undo2, Palette, Eye, Video, Settings } from '@acme/ui/icons';
import { Pressable, Text, View } from '@acme/ui/tw';
import { ScrollView } from '@acme/ui/scroll-view';
import { navigationCopy } from '../../copy/navigation';
import type { NavEntry } from '../../navigation/registry';
import { SPATIAL_SURFACE_GAP } from './spatial-workspace-layout';

const icons: Partial<Record<string, typeof Home>> = { Home, Sofa, LayoutGrid, Heart, ShoppingBag, Compass, Star, Box, Layers, Gamepad2, Navigation, User, MessageCircle, Search, Bell, Package, Truck, Undo2, Palette, Eye, Video, Settings };

interface SpatialTabRailProps {
  entries: readonly NavEntry[];
  selectedId: string | null;
  badges: Readonly<Partial<Record<string, number>>>;
  onSelect: (id: string) => void;
  menuOpen: boolean;
  onMenuPress?: () => void;
}

/** Compact physical-left presentation of the existing Expo Router tab set.
 * Each tab selects its existing navigator branch directly. The separate Menu
 * button is only for secondary routes, never a gateway to the tabs.
 */
export function SpatialTabRail({ entries, selectedId, badges, onSelect, menuOpen, onMenuPress }: SpatialTabRailProps) {
  const insets = useSafeInsets();
  return (
    <View style={{ width: 64 + insets.left, paddingLeft: insets.left + 4, paddingRight: 4, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12, marginRight: SPATIAL_SURFACE_GAP, marginVertical: SPATIAL_SURFACE_GAP }} className="min-h-0 shrink-0 items-center rounded-surface border border-border bg-surface-raised">
      <ScrollView className="min-h-0 w-full flex-1" contentContainerClassName="grow justify-center gap-2">
        <View role="tablist" aria-label={navigationCopy.primaryNav} className="items-center gap-2">
          {entries.map(entry => {
            const selected = selectedId === entry.id;
            const Icon = entry.icon ? icons[entry.icon] : undefined;
            const count = badges[entry.id] ?? 0;
            const label = entry.shortLabel ?? entry.label;
            return (
              <Pressable key={entry.id} role="tab" aria-selected={selected}
                aria-label={count > 0 ? entry.label + ', ' + count : entry.label}
                onPress={() => onSelect(entry.id)}
                className={`relative min-h-12 w-full items-center justify-center gap-1 rounded-control border px-1 py-2 focus-visible:outline-2 focus-visible:outline-focus ${selected ? 'border-border bg-surface-sunken' : 'border-transparent hover:bg-surface-sunken'}`}>
                {Icon ? <Icon size={23} className={selected ? 'text-accent' : 'text-text'} aria-hidden /> : null}
                <Text className={`text-center text-xs ${selected ? 'font-semibold text-accent' : 'text-text-muted'}`}>{label}</Text>
                {count > 0 ? <View aria-hidden className="absolute right-0 top-0 rounded-control bg-text px-1"><Text className="text-xs font-semibold tabular-nums text-text-inverse">{count > 99 ? '99+' : count}</Text></View> : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      {onMenuPress ? (
        <View className="mt-3 border-t border-border pt-3">
          <KitIconButton variant="ghost" aria-label={menuOpen ? navigationCopy.closeMenu : navigationCopy.openMenu}
            icon={menuOpen ? <X size={22} className="text-text" /> : <Menu size={22} className="text-text" />}
            onPress={onMenuPress} />
        </View>
      ) : null}
    </View>
  );
}
