'use client';
import { tv } from 'tailwind-variants';
import { haptics } from '../haptics';
import { Pressable, Text as TWText, View } from '../tw';
import { Text } from '../Text';
import { NEON_FIELD } from './neon-field';
import { resolveControlTone, toneVariants, type ControlTone } from '../preset/tones';
import type { Preset } from '../preset/presets';

const neonCheckbox = /*#__PURE__*/ tv({
  slots: {
    root:
      'min-h-11 flex-row items-center gap-3 self-start ' +
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
    wrap: 'relative h-8 w-8',
    plate: 'absolute left-1 top-1 h-7 w-7',
    box: 'h-7 w-7 items-center justify-center border-2 transition-colors duration-fast motion-reduce:transition-none',
    check: 'text-center font-display text-base leading-none',
    label: 'text-base font-semibold text-text',
  },
  variants: {
    tone: toneVariants(() => ({})),
    checked: {
      true: {},
      false: { box: 'border-silver-500 bg-ink-950', plate: 'hidden' },
    },
    disabled: { true: { root: 'opacity-50' } },
  },
  compoundVariants: (Object.entries(toneVariants((c) => c)) as [ControlTone, import('../preset/tones').ToneClasses][]).map(
    ([tone, c]) => ({ tone, checked: true, class: { box: `${c.face} ${c.controlKeyline}`, plate: c.plate, check: c.onFace } }),
  ),
});

export interface NeonCheckboxProps {
  /** Small corner (`rounded-sm`, 4px) on the box and its plate. Default true; false is square, labs only. */
  rounded?: boolean;
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
  tone?: ControlTone;
  preset?: Preset;
  /** Validation message under the box (the form binding passes it once touched). */
  error?: string;
  /**
   * Mixed state, for a "select all" box over a partial selection. It wins
   * over `checked` for what is drawn and announced (`aria-checked="mixed"`),
   * and a press reports `onChange(true)`.
   */
  indeterminate?: boolean;
  /**
   * Draw the box alone, as in a table's selection column. `label` is still
   * the control's accessible name; only the visible text is dropped.
   */
  hideLabel?: boolean;
}

/**
 * NeonBlade's neon checkbox as a solid badge tile: unchecked is a night
 * well, checked fills with the tone over a darker plate that steps out
 * behind it. Shared by the web and native Checkbox forks for
 * `variant="neon"`; the pressable is a real <button role="checkbox"> on web
 * and a Pressable with the checkbox role on native.
 */
export function NeonCheckbox({
  checked, onChange, label, disabled, className, tone, preset, error, indeterminate = false, hideLabel = false, rounded = true,
}: NeonCheckboxProps) {
  // Mixed draws as a filled box, like checked, with a dash for the mark.
  const s = neonCheckbox({ checked: checked || indeterminate, disabled, tone: resolveControlTone(tone, preset) });
  const state = indeterminate ? 'mixed' : checked;
  const box = (
    <Pressable
      role="checkbox"
      aria-checked={state}
      aria-label={label}
      aria-invalid={!!error}
      aria-disabled={disabled}
      accessibilityState={{ checked: state, disabled: !!disabled }}
      onPress={disabled ? undefined : () => { haptics.selection(); onChange(indeterminate || !checked); }}
      className={s.root({ className })}
    >
      <View aria-hidden className={s.wrap()}>
        <View className={s.plate({ className: rounded ? 'rounded-sm' : '' })} />
        <View className={s.box({ className: rounded ? 'rounded-sm' : '' })}>
          {indeterminate ? <TWText className={s.check()}>−</TWText> : checked ? <TWText className={s.check()}>✓</TWText> : null}
        </View>
      </View>
      {hideLabel ? null : <Text className={s.label()}>{label}</Text>}
    </Pressable>
  );
  if (!error) return box;
  return (
    <View className="gap-1">
      {box}
      <Text role="alert" className={NEON_FIELD.message}>{error}</Text>
    </View>
  );
}
