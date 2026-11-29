'use client';
import { space } from '@acme/theme';
import { AlertDialog, Column, RNHostView, Text, TextButton } from '@expo/ui/jetpack-compose';
import { verticalScroll } from '@expo/ui/jetpack-compose/modifiers';
import { MaterialHost } from './material-host.android.tsx';
import { View } from './tw';
import type { DialogProps } from './Dialog.tsx';

// The inline card stays the kit facade: it is a presentational surface for
// stories and previews, not a modal window.
export { DialogCard, type DialogCardProps, type DialogProps } from './Dialog.tsx';

/**
 * Android, PICO and Quest: the Material 3 `AlertDialog`
 * (`@expo/ui/jetpack-compose` AlertDialog). The title goes to the headline
 * slot (with `label` above it, or the caller's `header` in its place), the
 * description and `children` to the text slot, which scrolls when it runs
 * past the window, and `actions` to the confirm slot. Compose owns the
 * window, the scrim, focus and the back gesture; `closeOnBackdrop` and
 * `closeOnEscape` map to its `dismissOnClickOutside` and `dismissOnBackPress`.
 *
 * `children` and `actions` are kit (React Native) views, so each slot hosts
 * them through `RNHostView`, which takes its width from the dialog so text
 * wraps and rows fill. A dialog with no actions gets a "Close" text button in
 * place of the facade's close tile, unless `showCloseButton` is false. The
 * Material dialog names itself from its title, draws its own scrim, ends its
 * actions and always centres, so `ariaLabel`, `backdropOverlay`,
 * `backdropBlur`, `footerAlign`, `position` and the facade props (`preset`,
 * `color`, `size`, glow, marquee, dividers) do not apply.
 */
export function Dialog({
  open, onClose, title, description, children, actions, label, header,
  showCloseButton = true, closeOnBackdrop = true, closeOnEscape = true,
}: DialogProps) {
  if (!open) return null;
  return (
    <MaterialHost matchContents>
      <AlertDialog
        onDismissRequest={onClose}
        properties={{ dismissOnClickOutside: closeOnBackdrop, dismissOnBackPress: closeOnEscape }}
      >
        <AlertDialog.Title>
          {header ? (
            <RNHostView matchContents={{ vertical: true }}>
              <View>{header}</View>
            </RNHostView>
          ) : (
            <Column>
              {label ? <Text style={{ typography: 'labelLarge' }}>{label}</Text> : null}
              <Text>{title}</Text>
            </Column>
          )}
        </AlertDialog.Title>
        {description || children ? (
          <AlertDialog.Text>
            <Column verticalArrangement={{ spacedBy: space[4] }} modifiers={[verticalScroll()]}>
              {description ? <Text>{description}</Text> : null}
              {children ? (
                <RNHostView matchContents={{ vertical: true }}>
                  <View>{children}</View>
                </RNHostView>
              ) : null}
            </Column>
          </AlertDialog.Text>
        ) : null}
        {actions ? (
          <AlertDialog.ConfirmButton>
            <RNHostView matchContents={{ vertical: true }}>
              <View className="flex-row flex-wrap items-center justify-end gap-3">{actions}</View>
            </RNHostView>
          </AlertDialog.ConfirmButton>
        ) : showCloseButton ? (
          <AlertDialog.ConfirmButton>
            <TextButton onClick={onClose}>
              <Text>Close</Text>
            </TextButton>
          </AlertDialog.ConfirmButton>
        ) : null}
      </AlertDialog>
    </MaterialHost>
  );
}
