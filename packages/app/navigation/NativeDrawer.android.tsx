/**
 * Android drawer host: the Compose `ModalNavigationDrawer` from the local
 * `atelier-navigation` Expo module, wrapped around the shell's content column
 * through `RNHostView`. The rail is that column's sibling, so the drawer and
 * its scrim stop at the rail's left edge.
 */
import { requireNativeView } from 'expo';
import { useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useSafeInsets } from '@acme/ui';
import { Host, RNHostView } from '@acme/ui/native';
import { View } from '@acme/ui/tw';
import { navCopy } from './copy';
import { nativeNavPalette, toNativeNavRecords, type NativeNavItemRecord, type NativeNavPalette } from './native-nav';
import type { NativeDrawerProps } from './native-nav.types';

interface DrawerViewProps {
  readonly sections: readonly { readonly id: string; readonly label: string; readonly items: readonly NativeNavItemRecord[] }[];
  readonly selectedId: string | null;
  readonly title: string;
  readonly menuOpen: boolean;
  readonly safeArea: { readonly top: number; readonly bottom: number; readonly left: number; readonly right: number };
  readonly palette: NativeNavPalette;
  readonly onSelect: (event: { nativeEvent: { id: string } }) => void;
  readonly onDrawerClose: () => void;
  readonly children: ReactNode;
}

const DrawerView = requireNativeView<DrawerViewProps>('AtelierNavigation', 'DrawerView');

export function NativeDrawer({ sections, selectedId, badges, title, menuOpen, onSelect, onDrawerClose, children }: NativeDrawerProps) {
  const { top, bottom, left, right } = useSafeInsets();
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const sectionRecords = useMemo(
    () => sections.map((section) => ({ id: section.id, label: section.label, items: toNativeNavRecords(section.items, badges, navCopy.badge) })),
    [sections, badges],
  );
  const safeArea = useMemo(() => ({ top, bottom, left, right }), [top, bottom, left, right]);
  const palette = useMemo(() => nativeNavPalette(scheme), [scheme]);
  return (
    <Host colorScheme={scheme} style={{ flex: 1 }}>
      <DrawerView
        sections={sectionRecords}
        selectedId={selectedId}
        title={title}
        menuOpen={menuOpen}
        safeArea={safeArea}
        palette={palette}
        onSelect={({ nativeEvent }) => onSelect(nativeEvent.id)}
        onDrawerClose={onDrawerClose}
      >
        <RNHostView>
          <View className="flex-1">{children}</View>
        </RNHostView>
      </DrawerView>
    </Host>
  );
}
