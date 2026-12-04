'use client';
import { haptics } from './haptics';
import { PressScale } from './press-scale';
import { CONTROL_BASE, CONTROL_SQUARE, lookClasses, type ButtonVariant, type ControlSize } from './control-look';

export interface IconButtonBaseProps {
  icon: React.ReactNode;
  'aria-label': string;
  onPress?: () => void;
  className?: string;
  /**
   * `ghost` for nav bars, rows and the field clear button; `outline`; or
   * `solid` (the CTA colour) when the icon is the view's primary action.
   * Default `solid`, the same default as Button.
   */
  variant?: ButtonVariant;
  /** A square of the button heights: sm 36, md 44, lg 48 px. */
  size?: ControlSize;
  /** The danger colour on the chosen look. */
  destructive?: boolean;
  disabled?: boolean;
}


/** The rounded icon button used by controls that never need the cut skin. */
export function KitIconButton({ icon, onPress, variant = 'solid', size = 'md', destructive, disabled, className, 'aria-label': label }: IconButtonBaseProps) {
  const look = lookClasses(variant, { disabled, destructive });
  return (
    <PressScale
      onPress={disabled ? undefined : () => { haptics.tap(); onPress?.(); }}
      aria-disabled={disabled}
      aria-label={label}
      accessibilityState={{ disabled: !!disabled }}
      className={`${CONTROL_BASE} ${CONTROL_SQUARE[size]} self-start p-0 ${look.face} ${look.label} ${className ?? ''}`}
      outerClassName="self-start"
    >
      {icon}
    </PressScale>
  );
}
