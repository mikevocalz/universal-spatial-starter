'use client';
import { BottomSheet as ExpoBottomSheet, RNHostView } from '@expo/ui';
import { SheetSurface, type BottomSheetProps } from './BottomSheet.tsx';

export { SheetSurface, type BottomSheetProps, type SheetScheme, type SheetSurfaceProps } from './BottomSheet.tsx';

// Same detents as BottomSheet.tsx: 55% and 85%, never full screen.
const SNAP_POINTS = [{ fraction: 0.55 }, { fraction: 0.85 }];

/**
 * Apple: the SwiftUI sheet presents its content in its own view controller,
 * outside the React Native surface, so nothing above the kit surface
 * dispatches touches to it. `RNHostView` is the bridge `@expo/ui` provides
 * for that case: inside a presented sheet it attaches its own touch handler
 * and measures from itself (`ios/RNHostView.swift`,
 * `build/PresentedContentContext.js`). Without it the close button and any
 * Pressable in the body (a Dialog's kit Buttons, ConfirmDestructive's form)
 * would not receive taps.
 */
export function BottomSheet({ open, onClose, closeLabel, ...surfaceProps }: BottomSheetProps) {
  return (
    <ExpoBottomSheet isPresented={open} onDismiss={onClose} snapPoints={SNAP_POINTS}>
      <RNHostView>
        <SheetSurface {...surfaceProps} onClose={onClose} closeLabel={closeLabel} inSheet />
      </RNHostView>
    </ExpoBottomSheet>
  );
}
