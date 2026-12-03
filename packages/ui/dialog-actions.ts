import { Children, Fragment, isValidElement, type ReactNode } from 'react';

/** One button a system alert or confirmation dialog shows. */
export interface DialogActionSpec {
  readonly label: string;
  readonly role: 'default' | 'cancel' | 'destructive';
  readonly disabled: boolean;
  readonly onPress?: () => void;
}

/** The kit Button props the mapping reads (Button.tsx). */
interface ButtonLikeProps {
  title?: unknown;
  variant?: unknown;
  destructive?: unknown;
  disabled?: unknown;
  loading?: unknown;
  onPress?: (() => void) | undefined;
  children?: ReactNode;
}

function flatten(node: ReactNode): ButtonLikeProps[] {
  return Children.toArray(node).flatMap((child) => {
    if (!isValidElement<ButtonLikeProps>(child)) return [];
    if (child.type === Fragment) return flatten(child.props.children);
    return [child.props];
  });
}

/** The buttons a Dialog's `actions` map to, and whether every element in it mapped. */
export interface DialogActions {
  readonly specs: readonly DialogActionSpec[];
  /** False when some element is not a kit Button (no string `title`); a system alert could not show it. */
  readonly complete: boolean;
}

/**
 * Reads the kit Buttons a Dialog's `actions` holds (directly or inside
 * fragments) into the buttons a SwiftUI alert draws. A system alert can only
 * show buttons; an element without a string `title` is not one, and
 * `complete` turns false so the Dialog can use the sheet instead of losing it.
 *
 * Roles: a `destructive` Button is destructive. When a destructive action is
 * present, the first `ghost` Button is the cancel action, which is how the kit
 * pairs them (ConfirmDestructive, notify-modal's leading actions). SwiftUI
 * allows one cancel button per alert, and puts it where the platform expects.
 */
export function dialogActions(actions: ReactNode): DialogActions {
  const elements = flatten(actions);
  const buttons = elements.filter((props): props is ButtonLikeProps & { title: string } => typeof props.title === 'string');
  const hasDestructive = buttons.some((props) => props.destructive === true);
  let cancelTaken = false;
  const specs = buttons.map((props) => {
    let role: DialogActionSpec['role'] = 'default';
    if (props.destructive === true) role = 'destructive';
    else if (hasDestructive && props.variant === 'ghost' && !cancelTaken) {
      role = 'cancel';
      cancelTaken = true;
    }
    const spec: DialogActionSpec = { label: props.title, role, disabled: props.disabled === true || props.loading === true };
    return typeof props.onPress === 'function' ? { ...spec, onPress: props.onPress } : spec;
  });
  return { specs, complete: buttons.length === elements.length };
}

/** Which system surface a Dialog takes on Apple. */
export type AppleDialogSurface = 'alert' | 'confirmation' | 'sheet';

/**
 * A body (`children`), or an action that is not a kit Button, needs a sheet:
 * alerts and confirmation dialogs hold a title, a message and buttons,
 * nothing else. Otherwise, a destructive
 * choice on a compact window is a confirmation dialog, the iPhone action sheet
 * (Apple HIG, "Action sheets"); everything else is an alert. On wider windows
 * a confirmation dialog becomes a popover pointing at its trigger, and the
 * kit Dialog has no visible trigger to point at, so those stay alerts.
 */
export function appleDialogSurface(input: { hasBody: boolean; actions: DialogActions; compact: boolean }): AppleDialogSurface {
  if (input.hasBody || !input.actions.complete) return 'sheet';
  if (input.compact && input.actions.specs.some((action) => action.role === 'destructive')) return 'confirmation';
  return 'alert';
}
