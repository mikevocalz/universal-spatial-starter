'use client';
import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { space } from '@acme/theme';
import { Box, Column, ModalBottomSheet, useMaterialColors, type ModalBottomSheetRef } from '@expo/ui/jetpack-compose';
import { background, clip, padding, semantics, Shapes, size } from '@expo/ui/jetpack-compose/modifiers';
import { MaterialHost } from './material-host.android.tsx';
import { SheetSurface, type BottomSheetProps } from './BottomSheet.tsx';
import { useInstanceStore, useStore } from './use-instance-store';

export { SheetSurface, type BottomSheetProps, type SheetScheme, type SheetSurfaceProps } from './BottomSheet.tsx';

// Material 3 drag handle: 32 x 4 dp, 22 dp above and below
// (https://m3.material.io/components/bottom-sheets/specs, BottomSheetDefaults.DragHandle).
const HANDLE = { width: 32, height: 4, inset: 22 } as const;

/**
 * Android, PICO and Quest: the Material 3 `ModalBottomSheet` from
 * `@expo/ui/jetpack-compose`, hosted directly so the drag handle can be
 * drawn. The default handle is onSurfaceVariant at 40% opacity, under 3:1 on
 * the sheet in both schemes; the `DragHandle` slot draws it in the `outline`
 * role instead, the pair measured in docs/design/CONTRAST.md ("M3 sheet drag
 * handle"). The sheet's expand, collapse and dismiss accessibility actions
 * sit on Material's wrapper around the slot, so the custom handle keeps them.
 *
 * Opening, the animated close and the half and full stops follow the
 * universal `BottomSheet` this replaces (`src/universal/BottomSheet/index.android.tsx`):
 * the sheet stays mounted until `hide()` finishes, and the partial stop is on.
 * Unlike that component, reopening during the close animation mounts a new
 * sheet instead of leaving the controlled sheet hidden.
 */
export function BottomSheet({ open, onClose, closeLabel, ...surfaceProps }: BottomSheetProps) {
  const sheet = useRef<ModalBottomSheetRef>(null);
  // `hiding` marks a close animation in flight; `generation` keys the native sheet.
  const store = useInstanceStore(() => ({ mounted: open, hiding: false, generation: 0 }));
  const mounted = useStore(store, (s) => s.mounted);
  const generation = useStore(store, (s) => s.generation);

  useEffect(() => {
    const state = store.getState();
    if (open) {
      // Reopened during the close animation: `hide()` cannot be called back, so
      // a fresh sheet replaces the one on its way out.
      store.setState({ mounted: true, hiding: false, generation: state.hiding ? state.generation + 1 : state.generation });
      return;
    }
    if (!state.mounted) return;
    store.setState({ hiding: true });
    void (sheet.current?.hide() ?? Promise.resolve()).then(() => {
      if (store.getState().hiding) store.setState({ mounted: false, hiding: false });
    });
  }, [open, store]);

  if (!mounted) return null;
  return (
    // Fills the parent so React Native keeps a sized view; touches pass through to the page.
    <MaterialHost style={StyleSheet.absoluteFill} pointerEvents="none">
      <ModalBottomSheet key={generation} ref={sheet} onDismissRequest={onClose}>
        <ModalBottomSheet.DragHandle>
          <DragHandle />
        </ModalBottomSheet.DragHandle>
        <Column modifiers={[padding(space[4], 0, space[4], 0)]}>
          <SheetSurface {...surfaceProps} onClose={onClose} closeLabel={closeLabel} inSheet />
        </Column>
      </ModalBottomSheet>
    </MaterialHost>
  );
}

// Inside the Host, so the outline role is the palette the Host themes with.
function DragHandle() {
  const roles = useMaterialColors();
  return (
    <Box
      modifiers={[
        padding(0, HANDLE.inset, 0, HANDLE.inset),
        semantics({ contentDescription: 'Drag handle' }),
      ]}
    >
      <Box modifiers={[size(HANDLE.width, HANDLE.height), clip(Shapes.RoundedCorner(HANDLE.height / 2)), background(roles.outline)]} />
    </Box>
  );
}
