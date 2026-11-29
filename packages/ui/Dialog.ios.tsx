'use client';
import { useLayoutEffect } from 'react';
import { Alert, Button, ConfirmationDialog, Spacer, Text } from '@expo/ui/swift-ui';
import { accessibilityHidden, disabled as disabledModifier, frame } from '@expo/ui/swift-ui/modifiers';
import { BottomSheet } from './BottomSheet';
import { KitHost } from './KitHost';
import { Text as KitText, View } from './tw';
import { useWindowSizeClass } from './adaptive-panes/use-window-size-class';
import { appleDialogSurface, dialogActions, type DialogActionSpec } from './dialog-actions';
import { useInstanceStore } from './use-instance-store';
import type { DialogProps } from './Dialog.tsx';

// The inline card is a presentational surface for Storybook and layouts that
// draw it in place; it is never presented as a modal on Apple.
export { DialogCard, type DialogCardProps, type DialogProps } from './Dialog.tsx';

/**
 * Apple: the system surface for each kind of dialog, chosen in
 * dialog-actions.ts (`appleDialogSurface`).
 *
 * - Title, description and buttons: a SwiftUI `Alert`, or a
 *   `ConfirmationDialog` (the iPhone action sheet) when a destructive choice
 *   is offered on a compact window. The kit Buttons in `actions` become
 *   system buttons with their roles (`dialogActionSpecs`).
 * - Anything in `children`, or an action that is not a kit Button: the
 *   SwiftUI sheet (`BottomSheet`), because an alert cannot hold a form. The body and the kit Buttons render inside it,
 *   as ResponsiveDialog already does on compact windows.
 *
 * System alerts close when any button is pressed and cannot be closed by
 * tapping outside, so `closeOnBackdrop` and `closeOnEscape` do not apply and
 * an action cannot keep the alert open. Every dismissal reports `onClose`
 * once, so `open` stays the single source of truth. The facade props
 * (`size`, `preset`, `glow`, `borderBeam` and the rest) style the drawn card
 * and are not applied here.
 */
export function Dialog({ open, onClose, title, description, children, actions }: DialogProps) {
  const sizeClass = useWindowSizeClass();
  const mapped = dialogActions(actions);
  const surface = appleDialogSurface({ hasBody: children != null, actions: mapped, compact: sizeClass === 'compact' });
  // Whether this presentation's close has been reported. Set when `open`
  // goes false (the caller closed it, often from a button's onPress) and
  // cleared when it opens, during commit, so a native dismissal that arrives
  // after a button already closed the dialog is not reported a second time.
  const closed = useInstanceStore(() => ({ reported: !open }));
  useLayoutEffect(() => {
    closed.setState({ reported: !open });
  }, [open, closed]);

  if (surface === 'sheet') {
    return (
      <BottomSheet open={open} onClose={onClose} closeLabel="Close" title={title} scheme="system">
        {description ? <KitText className="pb-2 text-base leading-snug text-text-muted">{description}</KitText> : null}
        {children}
        {actions ? <View className="mt-4 flex-row flex-wrap items-center justify-end gap-3">{actions}</View> : null}
      </BottomSheet>
    );
  }

  // Native dismissal (any button, or the system closing it) reports false.
  const onIsPresentedChange = (presented: boolean) => {
    if (presented || closed.getState().reported) return;
    closed.setState({ reported: true });
    onClose();
  };
  const parts = (
    <>
      <SystemDialogTrigger surface={surface} />
      <SystemDialogActions surface={surface} specs={mapped.specs} />
      {description ? <SystemDialogMessage surface={surface} text={description} /> : null}
    </>
  );
  return (
    <KitHost matchContents>
      {surface === 'confirmation' ? (
        <ConfirmationDialog title={title} titleVisibility="visible" isPresented={open} onIsPresentedChange={onIsPresentedChange}>
          {parts}
        </ConfirmationDialog>
      ) : (
        <Alert title={title} isPresented={open} onIsPresentedChange={onIsPresentedChange}>
          {parts}
        </Alert>
      )}
    </KitHost>
  );
}

type SystemSurface = Exclude<ReturnType<typeof appleDialogSurface>, 'sheet'>;

/**
 * SwiftUI attaches an alert to a view, its trigger. The kit Dialog is opened
 * by `open`, not by a control inside it, so the trigger is a 1 pt spacer
 * (it draws nothing) hidden from VoiceOver, sized so the Host lays it out.
 */
function SystemDialogTrigger({ surface }: { surface: SystemSurface }) {
  const Slot = surface === 'confirmation' ? ConfirmationDialog.Trigger : Alert.Trigger;
  return (
    <Slot>
      <Spacer modifiers={[frame({ width: 1, height: 1 }), accessibilityHidden(true)]} />
    </Slot>
  );
}

function SystemDialogActions({ surface, specs }: { surface: SystemSurface; specs: readonly DialogActionSpec[] }) {
  // No actions: SwiftUI adds its own OK button, which dismisses.
  if (specs.length === 0) return null;
  const Slot = surface === 'confirmation' ? ConfirmationDialog.Actions : Alert.Actions;
  return (
    <Slot>
      {specs.map((spec, index) => (
        <Button
          key={`${spec.label}-${index}`}
          label={spec.label}
          role={spec.role}
          onPress={spec.onPress}
          modifiers={spec.disabled ? [disabledModifier(true)] : undefined}
        />
      ))}
    </Slot>
  );
}

function SystemDialogMessage({ surface, text }: { surface: SystemSurface; text: string }) {
  const Slot = surface === 'confirmation' ? ConfirmationDialog.Message : Alert.Message;
  return (
    <Slot>
      <Text>{text}</Text>
    </Slot>
  );
}
