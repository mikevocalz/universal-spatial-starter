'use client';
import { Pressable } from 'react-native';
import { DropdownMenu, DropdownMenuItem, RNHostView, Text, useMaterialColors } from '@expo/ui/jetpack-compose';
import { MaterialHost } from './material-host.android.tsx';
import { View } from './tw';
import { useInstanceStore, useStore } from './use-instance-store';
import type { MenuAction, MenuProps } from './Menu.types';

// As MenuView: a clipped popup drops the status bar offset and detaches from
// an anchor near the bottom of an edge-to-edge window.
const POPUP_PROPERTIES = { clippingEnabled: false } as const;

/**
 * Android, PICO and Quest: the Material 3 `DropdownMenu` anchored to the
 * trigger, in the kit's MaterialHost. Menu.native.tsx uses
 * `@expo/ui/community/menu`, whose Android `MenuView` makes its own `Host`
 * with only a `colorScheme` (`src/community/menu/MenuView.android.tsx`), so
 * the ATELIER roles could not reach it.
 *
 * The trigger is the caller's view, hosted through `RNHostView` and opened by
 * a press, as `MenuView` does. A destructive item takes the theme's `error`
 * role. Material menus have no title slot, so `title` is unused here, as it is
 * in `MenuView` on Android.
 */
export function Menu({ children, actions, onAction, className }: MenuProps) {
  const store = useInstanceStore(() => ({ expanded: false }));
  const expanded = useStore(store, (s) => s.expanded);
  const close = () => store.setState({ expanded: false });
  return (
    <View className={className}>
      <MaterialHost matchContents>
        <DropdownMenu expanded={expanded} onDismissRequest={close} properties={POPUP_PROPERTIES}>
          <DropdownMenu.Trigger>
            <RNHostView matchContents>
              {/* As MenuView: no click sound and no extra accessibility node; the trigger declares its own role. */}
              <Pressable android_disableSound focusable={false} accessible={false} onPress={() => store.setState({ expanded: true })}>
                {children}
              </Pressable>
            </RNHostView>
          </DropdownMenu.Trigger>
          <DropdownMenu.Items>
            <MenuItems actions={actions} onAction={(id) => { close(); onAction(id); }} />
          </DropdownMenu.Items>
        </DropdownMenu>
      </MaterialHost>
    </View>
  );
}

// Inside the Host, so the error role is the palette the Host themes with.
function MenuItems({ actions, onAction }: { actions: readonly MenuAction[]; onAction: (id: string) => void }) {
  const roles = useMaterialColors();
  return (
    <>
      {actions.map((action) => (
        <DropdownMenuItem
          key={action.id}
          enabled={!action.disabled}
          elementColors={action.destructive ? { textColor: roles.error } : undefined}
          onClick={() => onAction(action.id)}
        >
          <DropdownMenuItem.Text>
            <Text>{action.title}</Text>
          </DropdownMenuItem.Text>
        </DropdownMenuItem>
      ))}
    </>
  );
}
