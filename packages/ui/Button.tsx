'use client';
import { lazy, Suspense } from 'react';
import { Platform } from 'react-native';
import { PressScale } from './press-scale';
import { Text, View } from './tw';
import { haptics } from './haptics';
import type { SpinnerRole } from './control-spinner';
import type { GlowIntensity } from './neon/glow';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';
import {
  CONTROL_BASE, CONTROL_HEIGHT, CONTROL_LABEL, CONTROL_PAD, cutCorner, lookClasses, outerLayout,
  type ButtonVariant, type ControlSize, type CutOption,
} from './control-look';

// The spinner (ActivityIndicator) loads the first time a button shows `loading`.
const ControlSpinner = lazy(() => import('./control-spinner').then((m) => ({ default: m.ControlSpinner })));
// The labs corner-cut face loads only when a button sets `cut`.
const CutButton = lazy(() => import('./button-cut').then((m) => ({ default: m.ToneCutButton })));

interface ButtonBaseProps {
  title: string;
  /**
   * `solid` (default) is the CTA colour: the view's one primary action.
   * `outline` for secondary actions, `ghost` for tertiary ones in toolbars
   * and rows. Three looks, no others.
   */
  variant?: ButtonVariant;
  /** sm 36, md 44, lg 48 px tall; the same heights as IconButton and LinkButton. */
  size?: ControlSize;
  /** The danger colour on the chosen look: deletes, cancellations, sign-out of every device. */
  destructive?: boolean;
  disabled?: boolean;
  /** Shows a spinner beside the label and blocks presses. */
  loading?: boolean;
  fullWidth?: boolean;
  onPress?: () => void;
  className?: string;
  'aria-label'?: string;
  /**
   * Extra context read after the label ("Goes to the last page"). Native only
   * where the platform honours it; on web it lands as aria-description.
   */
  accessibilityHint?: string;
}

/** The kit face: control radius, token colours. Neon options are not accepted here. */
interface KitButtonProps extends ButtonBaseProps {
  cut?: false;
  tone?: never;
  preset?: never;
  glow?: never;
  accent?: never;
  rounded?: never;
}

/** Labs only: the neon corner-cut face, opt-in. */
interface CutButtonOptions extends ButtonBaseProps {
  /** Draw the neon corner cut; `true` cuts the bottom-right corner. */
  cut: Exclude<CutOption, false>;
  /** Colour family. Overrides `preset`. */
  tone?: ControlTone;
  /** Theme by preset (Cobalt royal, Amber orange, Clay brick, Azure carolina). Default Amber. */
  preset?: Preset;
  /** The preset's second voice in place of its main tone. */
  accent?: boolean;
  /** Accent glow around the cut shape. Off by default. */
  glow?: boolean | GlowIntensity;
  /** Soft corners on the cut frame. Default true; false draws the square cut. */
  rounded?: boolean;
}

export type ButtonProps = KitButtonProps | CutButtonOptions;

/**
 * The kit's button (UI pass decision 5): three looks, three sizes, the
 * control radius, the `focus` ring, one pressed state (the pressed tone on
 * web, PressScale's spring on native). Use LinkButton when the action
 * navigates.
 */
export function Button(props: ButtonProps) {
  const {
    title, onPress, variant = 'solid', size = 'md', destructive, disabled, fullWidth, loading, className, ...rest
  } = props;
  const corner = cutCorner(props.cut);
  if (corner) {
    const { tone, preset, accent, glow, rounded = true } = props as CutButtonOptions;
    return (
      // The box holds the control's height while the labs face loads, so nothing below it moves.
      <Suspense fallback={<Text aria-hidden className={`${CONTROL_HEIGHT[size]} ${fullWidth ? 'w-full' : 'self-start'}`}> </Text>}>
      <CutButton
        title={title}
        look={variant}
        tone={tone}
        preset={preset}
        accent={accent}
        destructive={destructive}
        size={size}
        corner={corner}
        rounded={rounded}
        glow={glow}
        disabled={disabled}
        loading={loading}
        fullWidth={fullWidth}
        onPress={onPress}
        className={className}
        aria-label={props['aria-label']}
        accessibilityHint={props.accessibilityHint}
      />
      </Suspense>
    );
  }
  const off = !!(disabled || loading);
  // Loading keeps its look (the action is still the one being taken); disabled drops to the unavailable face.
  const look = lookClasses(variant, { disabled: !!disabled, destructive });
  const width = fullWidth ? 'w-full self-auto' : 'self-start';
  return (
    <PressScale
      onPress={off ? undefined : () => { haptics.tap(); onPress?.(); }}
      aria-disabled={off}
      aria-busy={loading || undefined}
      aria-label={rest['aria-label']}
      accessibilityHint={rest.accessibilityHint}
      // Web carries `aria-disabled` only: the `disabled` attribute would drop keyboard focus when a button
      // disables itself after a press (a sent message, a one-shot resend). Presses are blocked above either way.
      accessibilityState={Platform.OS === 'web' ? undefined : { disabled: !!disabled }}
      className={`${CONTROL_BASE} ${CONTROL_HEIGHT[size]} ${CONTROL_PAD[size]} ${look.face} ${width} ${className ?? ''}`}
      outerClassName={fullWidth ? 'w-full' : outerLayout(className)}
    >
      {loading ? <Suspense fallback={<View aria-hidden className="h-5 w-5" />}><ControlSpinner role={disabled ? 'text-muted' : labelRole(variant, destructive)} /></Suspense> : null}
      <Text
        className={`font-display tracking-wide ${CONTROL_LABEL[size]} ${look.label} ${fullWidth ? 'min-w-0 shrink whitespace-normal text-center' : 'whitespace-nowrap'}`}
      >
        {title}
      </Text>
    </PressScale>
  );
}

/** The colour role of a label, so a spinner beside it matches. */
export function labelRole(variant: ButtonVariant, destructive?: boolean): SpinnerRole {
  if (variant === 'solid') return destructive ? 'on-danger' : 'on-cta';
  return destructive ? 'danger' : 'text';
}
