'use client';
import type { ReactNode } from 'react';
import { tv } from 'tailwind-variants';
import { ActivityIndicator } from 'react-native';
import { PressScale } from '../press-scale';
import { Text, View } from '../tw';
import { haptics } from '../haptics';
import { CornerCutFrame } from './CornerCutFrame';
import { ROUND_RADIUS, type CutCorner } from './corner-cut';
import type { GlowIntensity } from './glow';
import { TONE_CLASSES, toneHex, type ControlTone } from '../preset/tones';
import { outerLayout, type ButtonVariant, type ControlSize } from '../control-look';
import { DISABLED_FRAME_TONE, frameTone } from '../control-cut';

/*
  Labs only (UI pass decision 1). The neon corner-cut face that Button,
  IconButton and LinkButton draw when a caller passes `cut`. Solid and outline
  draw a CornerCutFrame inside the pressable, so the root owns the hit area,
  focus ring and press sink (web: the face drops into its depth plate;
  native: PressScale's spring). Ghost has no frame: a tone label and a soft
  tint on hover. No ATELIER route renders this face.
*/
const cutButton = /*#__PURE__*/ tv({
  slots: {
    root:
      'group shrink-0 self-start border-0 bg-transparent transition-transform duration-fast ' +
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg ' +
      'motion-reduce:transition-none',
    label: 'whitespace-nowrap font-display tracking-wide',
  },
  variants: {
    look: {
      solid: { root: 'flex-col items-stretch active:translate-x-[3px] active:translate-y-[3px]' },
      outline: { root: 'flex-col items-stretch active:translate-x-[3px] active:translate-y-[3px]' },
      ghost: { root: 'relative flex-row items-center justify-center gap-2' },
    },
    size: {
      sm: { label: 'text-sm md:text-base' },
      md: { label: 'text-sm md:text-base' },
      lg: { label: 'text-base md:text-lg' },
    },
    disabled: {
      true: { root: 'cursor-not-allowed active:translate-x-0 active:translate-y-0', label: 'text-ink-400' },
    },
    fullWidth: { true: { root: 'w-full self-auto', label: 'min-w-0 shrink whitespace-normal text-center' } },
  },
  compoundVariants: [
    // Ghost pads its own root to the framed face's height; never under 44 pt / 48 dp.
    { look: 'ghost', size: 'sm', class: { root: 'min-h-11 px-3 py-2.5 android:min-h-12' } },
    { look: 'ghost', size: 'md', class: { root: 'min-h-11 px-4 py-[14px] android:min-h-12 md:px-5 md:py-4' } },
    { look: 'ghost', size: 'lg', class: { root: 'min-h-12 px-5 py-[18px] md:px-6 md:py-[22px]' } },
  ],
  defaultVariants: { look: 'solid', size: 'md', disabled: false },
});

const TINT =
  'pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-fast group-hover:opacity-100 motion-reduce:transition-none';

/** Corner-cut face padding and cut length per size. */
export const CUT_FACE = {
  sm: { className: 'px-5 py-2.5', cut: 10 },
  md: { className: 'px-6 py-3 md:px-8 md:py-3.5', cut: 14 },
  lg: { className: 'px-8 py-4 md:px-10 md:py-5', cut: 18 },
} as const;

/** Square cut tiles for IconButton. */
export const CUT_TILE = {
  sm: { className: 'h-9 w-9', cut: 8 },
  md: { className: 'h-11 w-11', cut: 10 },
  lg: { className: 'h-12 w-12', cut: 12 },
} as const;

/** Solid labels sit on the tone face, outline labels on the night face, ghost labels on the page. */
export function cutLabelTone(look: ButtonVariant, tone: ControlTone) {
  const c = TONE_CLASSES[tone];
  return look === 'solid' ? c.onFace : look === 'ghost' ? c.pageText : c.text;
}

export interface CutFaceProps {
  look: ButtonVariant;
  tone: ControlTone;
  size: ControlSize;
  corner: CutCorner;
  rounded: boolean;
  disabled: boolean;
  glow?: boolean | GlowIntensity;
  /** IconButton tiles are square and sink 2px; buttons pad and sink 3px. */
  tile?: boolean;
  className?: string;
  children: ReactNode;
}

/** The frame (or, for ghost, the hover tint) a cut control draws inside its pressable. */
export function CutFace({ look, tone, size, corner, rounded, disabled, glow = false, tile = false, className, children }: CutFaceProps) {
  if (look === 'ghost') {
    return (
      <>
        <View aria-hidden className={`${TINT} ${TONE_CLASSES[tone].soft}`} />
        {children}
      </>
    );
  }
  const face = tile ? CUT_TILE[size] : CUT_FACE[size];
  return (
    <CornerCutFrame
      radius={rounded ? ROUND_RADIUS : 0}
      tone={disabled ? DISABLED_FRAME_TONE : frameTone(look, tone)}
      variant={disabled || look === 'outline' ? 'outline' : 'solid'}
      corner={corner}
      cut={face.cut}
      depth={disabled ? 0 : tile ? 3 : 4}
      glow={disabled ? false : glow}
      className={`${tile ? 'items-center' : 'flex-row items-center gap-2'} justify-center ${face.className} ${className ?? ''}`}
    >
      {children}
    </CornerCutFrame>
  );
}

export interface CutButtonProps {
  title: string;
  look: ButtonVariant;
  tone: ControlTone;
  size: ControlSize;
  corner: CutCorner;
  rounded: boolean;
  glow?: boolean | GlowIntensity;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  onPress?: () => void;
  className?: string;
  'aria-label'?: string;
  accessibilityHint?: string;
}

/** Button's `cut` face. */
export function CutButton({
  title, look, tone, size, corner, rounded, glow, disabled, loading, fullWidth, onPress, className, ...a11y
}: CutButtonProps) {
  const off = !!(disabled || loading);
  const s = cutButton({ look, size, disabled: off, fullWidth });
  const labelClass = s.label({ className: off ? undefined : cutLabelTone(look, tone) });
  return (
    <PressScale
      onPress={off ? undefined : () => { haptics.tap(); onPress?.(); }}
      aria-disabled={off}
      aria-busy={loading || undefined}
      accessibilityState={{ disabled: off }}
      className={s.root({ className })}
      outerClassName={fullWidth ? 'w-full' : outerLayout(className)}
      {...a11y}
    >
      <CutFace look={look} tone={tone} size={size} corner={corner} rounded={rounded} disabled={!!disabled} glow={glow}>
        {loading ? <ActivityIndicator aria-hidden size="small" color={look === 'solid' && !off ? toneHex(tone).on : undefined} /> : null}
        <Text className={labelClass}>{title}</Text>
      </CutFace>
    </PressScale>
  );
}
