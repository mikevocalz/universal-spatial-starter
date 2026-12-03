'use client';
import { haptics } from './haptics';
import { PressScale } from './press-scale';
import { CutFace, cutLabelTone } from './neon/CutButton';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';
import {
  CONTROL_BASE, CONTROL_SQUARE, cutCorner, cutTone, lookClasses,
  type ButtonVariant, type ControlSize, type CutOption,
} from './control-look';

interface IconButtonBaseProps {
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

interface KitIconButtonProps extends IconButtonBaseProps {
  cut?: false;
  tone?: never;
  preset?: never;
  rounded?: never;
}

/** Labs only: the neon corner-cut tile, opt-in. */
interface CutIconButtonProps extends IconButtonBaseProps {
  /** Draw the neon corner cut; `true` cuts the bottom-right corner. */
  cut: Exclude<CutOption, false>;
  tone?: ControlTone;
  preset?: Preset;
  /** Soft corners on the cut frame. Default true. */
  rounded?: boolean;
}

export type IconButtonProps = KitIconButtonProps | CutIconButtonProps;

/**
 * The kit's icon button: Button's looks, heights, radius, focus ring and
 * pressed state on a square. The root carries the label colour
 * (currentColor) for icons that set none; a caller's own icon class wins.
 */
export function IconButton(props: IconButtonProps) {
  const { icon, onPress, variant = 'solid', size = 'md', destructive, disabled, className } = props;
  const corner = cutCorner(props.cut);
  const press = disabled ? undefined : () => { haptics.tap(); onPress?.(); };
  if (corner) {
    const { tone: toneProp, preset, rounded = true } = props as CutIconButtonProps;
    const tone = cutTone({ tone: toneProp, preset, destructive });
    const iconColor = disabled ? 'text-ink-400' : cutLabelTone(variant, tone);
    // A frameless cut ghost is its own target: never under 44 pt.
    const ghostBox = variant === 'ghost' ? `relative items-center justify-center ${size === 'lg' ? 'h-12 w-12' : 'h-11 w-11'}` : '';
    return (
      <PressScale
        onPress={press}
        aria-disabled={disabled}
        aria-label={props['aria-label']}
        accessibilityState={{ disabled: !!disabled }}
        className={`group shrink-0 self-start border-0 bg-transparent ${ghostBox} ${iconColor} ${className ?? ''}`}
        outerClassName="self-start"
      >
        <CutFace look={variant} tone={tone} size={size} corner={corner} rounded={rounded} disabled={!!disabled} tile className={iconColor}>
          {icon}
        </CutFace>
      </PressScale>
    );
  }
  const look = lookClasses(variant, { disabled, destructive });
  return (
    <PressScale
      onPress={press}
      aria-disabled={disabled}
      aria-label={props['aria-label']}
      accessibilityState={{ disabled: !!disabled }}
      className={`${CONTROL_BASE} ${CONTROL_SQUARE[size]} self-start p-0 ${look.face} ${look.label} ${className ?? ''}`}
      outerClassName="self-start"
    >
      {icon}
    </PressScale>
  );
}
