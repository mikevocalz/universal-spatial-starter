'use client';
import { isValidElement } from 'react';
import { List as ExpoList, ListItem as ExpoListItem } from '@expo/ui';
import { MaterialHost } from './material-host.android.tsx';
import { NativeSlot } from './NativeSlot.native';
import type { ListProps, ListItemProps } from './List.types';

/**
 * Platform list. Android: the same universal list as List.native.tsx, in the
 * kit's MaterialHost so it takes dynamic colour or the ATELIER roles.
 *
 * Worth handing over for the same reason as the slider: row recycling, the
 * platform's own pull-to-refresh, swipe affordances and selection semantics are
 * behaviour rather than appearance, and the native implementations already have
 * them.
 *
 * Rows may still hold kit components: `ListItem` bridges its children through
 * `NativeSlot` (RNHostView), so an Avatar or a Badge renders inside a native
 * row with its classNames intact.
 *
 * Still not a replacement for `VirtualList` (@legendapp/list): that one
 * virtualises long, uniform React Native lists. Use this where the platform's
 * own list behaviour — pull to refresh, native separators and selection — is
 * what matters.
 */
export function List({ children, onRefresh }: ListProps) {
  return (
    <MaterialHost matchContents>
      <ExpoList onRefresh={onRefresh}>{children}</ExpoList>
    </MaterialHost>
  );
}

export function ListItem({ children, onPress, leading, trailing, supportingText }: ListItemProps) {
  return (
    <ExpoListItem
      onPress={onPress}
      leading={isValidElement(leading) ? <NativeSlot>{leading}</NativeSlot> : leading}
      trailing={isValidElement(trailing) ? <NativeSlot>{trailing}</NativeSlot> : trailing}
      supportingText={supportingText}
    >
      {isValidElement(children) ? <NativeSlot>{children}</NativeSlot> : children}
    </ExpoListItem>
  );
}
