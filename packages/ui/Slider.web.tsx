'use client';
import { tv } from 'tailwind-variants';
import { Input, Label } from './html';
import { View } from './tw';
import { NEON_FIELD } from './cards/neon-field';
import { FIELD_FACE } from './control-look';
import { TONE_CLASSES, resolveControlTone, toneHex } from './preset/tones';
import type { SliderProps } from './Slider.types';

// The kit's slider on web: a real <input type="range"> (keyboard, screen
// reader values and pointer drag come from the browser). The track is the
// sunken surface under a `border-strong` edge, filled to the value in
// `accent`, the selection colour; the thumb is an accent slab at the small
// radius, ringed in `focus` on keyboard focus. The fill length reads a CSS
// custom property set from props (--pct).
const slider = /*#__PURE__*/ tv({
  slots: {
    root: 'gap-2',
    label: FIELD_FACE.label,
    input:
      'h-11 w-full cursor-pointer appearance-none bg-transparent focus:outline-none disabled:cursor-not-allowed ' +
      '[&::-webkit-slider-runnable-track]:h-2.5 [&::-webkit-slider-runnable-track]:rounded-sm [&::-webkit-slider-runnable-track]:border ' +
      '[&::-webkit-slider-runnable-track]:border-border-strong ' +
      '[&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--color-accent)_0_var(--pct),var(--color-surface-sunken)_var(--pct)_100%)] ' +
      // The track's content box is 10px (h-2.5 inside a 1px border), so a 24px thumb sits at -7px.
      '[&::-webkit-slider-thumb]:-mt-[7px] [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none ' +
      '[&::-webkit-slider-thumb]:rounded-sm [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface-raised [&::-webkit-slider-thumb]:bg-accent ' +
      '[&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-fast motion-reduce:[&::-webkit-slider-thumb]:transition-none ' +
      'active:[&::-webkit-slider-thumb]:scale-110 motion-reduce:active:[&::-webkit-slider-thumb]:scale-100 ' +
      'focus-visible:[&::-webkit-slider-thumb]:ring-2 focus-visible:[&::-webkit-slider-thumb]:ring-focus ' +
      'focus-visible:[&::-webkit-slider-thumb]:ring-offset-2 focus-visible:[&::-webkit-slider-thumb]:ring-offset-bg ' +
      'disabled:[&::-webkit-slider-runnable-track]:border-border ' +
      'disabled:[&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--color-border-strong)_0_var(--pct),var(--color-surface-sunken)_var(--pct)_100%)] ' +
      'disabled:[&::-webkit-slider-thumb]:bg-border-strong ' +
      '[&::-moz-range-track]:h-2 [&::-moz-range-track]:rounded-sm [&::-moz-range-track]:border [&::-moz-range-track]:border-border-strong ' +
      '[&::-moz-range-track]:bg-surface-sunken [&::-moz-range-progress]:h-2 [&::-moz-range-progress]:rounded-sm [&::-moz-range-progress]:bg-accent ' +
      '[&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-sm [&::-moz-range-thumb]:border-2 ' +
      '[&::-moz-range-thumb]:border-surface-raised [&::-moz-range-thumb]:bg-accent ' +
      'focus-visible:[&::-moz-range-thumb]:ring-2 focus-visible:[&::-moz-range-thumb]:ring-focus ' +
      'focus-visible:[&::-moz-range-thumb]:ring-offset-2 focus-visible:[&::-moz-range-thumb]:ring-offset-bg ' +
      'disabled:[&::-moz-range-progress]:bg-border-strong disabled:[&::-moz-range-thumb]:bg-border-strong',
  },
});

// Labs only (`variant="neon"`): a night well behind a heavy ink keyline, a
// solid tone fill and a white slab thumb keyed in night that glows in the
// tone on keyboard focus. --fill carries the tone colour.
const neonSlider = /*#__PURE__*/ tv({
  slots: {
    root: 'gap-2',
    label: NEON_FIELD.label,
    input:
      'h-7 w-full cursor-pointer appearance-none bg-transparent focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ' +
      '[&::-webkit-slider-runnable-track]:h-3 [&::-webkit-slider-runnable-track]:border-2 [&::-webkit-slider-runnable-track]:border-ink-800 ' +
      '[&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--fill)_0_var(--pct),var(--color-ink-950)_var(--pct)_100%)] ' +
      '[&::-webkit-slider-thumb]:-mt-2 [&::-webkit-slider-thumb]:h-6 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none ' +
      '[&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-ink-950 [&::-webkit-slider-thumb]:bg-ink-50 ' +
      '[&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:duration-fast motion-reduce:[&::-webkit-slider-thumb]:transition-none ' +
      'active:[&::-webkit-slider-thumb]:scale-110 focus-visible:[&::-webkit-slider-thumb]:shadow-[0_0_14px_0_var(--fill)] ' +
      '[&::-moz-range-track]:h-2 [&::-moz-range-track]:border-2 [&::-moz-range-track]:border-ink-800 [&::-moz-range-track]:bg-ink-950 ' +
      '[&::-moz-range-progress]:h-2 [&::-moz-range-progress]:bg-[var(--fill)] ' +
      '[&::-moz-range-thumb]:h-6 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-xs [&::-moz-range-thumb]:border-2 ' +
      '[&::-moz-range-thumb]:border-ink-950 [&::-moz-range-thumb]:bg-ink-50 focus-visible:[&::-moz-range-thumb]:shadow-[0_0_14px_0_var(--fill)]',
  },
});

export function Slider({
  value, onValueChange, min = 0, max = 1, step, disabled, label, className, variant, tone, preset,
}: SliderProps) {
  const neon = variant === 'neon';
  const resolved = resolveControlTone(tone, preset);
  const s = neon ? neonSlider() : slider();
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  const nameplate = neon ? `${TONE_CLASSES[resolved].face} ${TONE_CLASSES[resolved].onFace}` : '';
  return (
    <View className={s.root({ className })}>
      {label ? <Label className={`${s.label()} ${nameplate}`}>{label}</Label> : null}
      <Input
        {...({ type: 'range', min, max, step: step ?? 'any', disabled } as object)}
        aria-label={label ?? 'Value'}
        value={String(value)}
        onChangeText={(next: string) => onValueChange(Number.parseFloat(next))}
        className={s.input()}
        // Computed: the fill length comes from value/min/max, and on the labs track the fill colour from the tone.
        style={(neon ? { '--fill': toneHex(resolved).face, '--pct': `${pct}%` } : { '--pct': `${pct}%` }) as object}
      />
    </View>
  );
}
