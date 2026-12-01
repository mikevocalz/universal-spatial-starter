'use client';
import { Button, Host, Popover, Text } from '@expo/ui/swift-ui';
import { padding } from '@expo/ui/swift-ui/modifiers';
import { View } from './tw';
import { useInstanceStore, useStore } from './use-instance-store';
import type { TooltipProps } from './Tooltip.types';

/** SwiftUI has no TooltipBox equivalent; use a separate native help trigger rather than intercepting the action. */
export function Tooltip({ label, children, helpLabel = 'Info' }: TooltipProps) {
  const store = useInstanceStore(() => ({ open: false }));
  const open = useStore(store, (state) => state.open);
  return (
    <View className="flex-row items-center gap-1">
      {children}
      <Host matchContents>
        <Popover isPresented={open} onIsPresentedChange={(next) => store.setState({ open: next })}>
          <Popover.Trigger><Button label={helpLabel} onPress={() => store.setState({ open: true })} /></Popover.Trigger>
          <Popover.Content><Text modifiers={[padding({ all: 12 })]}>{label}</Text></Popover.Content>
        </Popover>
      </Host>
    </View>
  );
}
