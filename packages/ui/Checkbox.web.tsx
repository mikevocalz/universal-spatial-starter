'use client';
import { useId } from 'react';
import { tv } from 'tailwind-variants';
import { haptics } from './haptics';
import { Pressable, View } from './tw';
import { Text } from './Text';
import { Check, Minus } from './icons';
import { NeonCheckbox, type NeonCheckboxProps } from './cards/NeonCheckbox';
import { FIELD_FACE, FOCUS_RING } from './control-look';

export interface CheckboxProps extends NeonCheckboxProps {
  /**
   * Default: the kit box (a small-radius box under a `border-strong` edge
   * that fills with the selection colour). `neon` draws the labs night tile
   * that fills with the tone; `tone`, `preset` and `rounded` apply only
   * there. Keep `neon` to the labs routes.
   */
  variant?: 'default' | 'neon';
}

const checkbox = /*#__PURE__*/ tv({
  slots: {
    root: `min-h-11 flex-row items-center gap-3 self-start rounded-control ${FOCUS_RING}`,
    box: 'h-6 w-6 items-center justify-center rounded-sm border-2 transition-colors duration-fast motion-reduce:transition-none',
    mark: 'text-on-accent',
    label: 'font-sans text-base text-text',
  },
  variants: {
    filled: {
      true: { box: 'border-accent bg-accent' },
      false: { box: 'border-border-strong bg-surface-raised' },
    },
    error: { true: {} },
    disabled: {
      true: { root: 'cursor-not-allowed', box: 'border-border bg-surface-sunken', mark: 'text-text-muted', label: 'text-text-muted' },
    },
  },
  compoundVariants: [{ filled: false, error: true, disabled: false, class: { box: 'border-danger' } }],
  defaultVariants: { filled: false, error: false, disabled: false },
});

/**
 * The kit checkbox: a real `<button role="checkbox">` on web and a Pressable
 * with the checkbox role on native, the whole row (box and label) the 44px
 * target. Checked and mixed fill the box with `accent`, the selection colour,
 * and draw the mark in `on-accent`. An error edges an empty box in `danger`
 * and sits under the row as an alert.
 */
function KitCheckbox({
  checked, onChange, label, disabled, className, error, indeterminate = false, hideLabel = false,
}: CheckboxProps) {
  const s = checkbox({ filled: checked || indeterminate, error: !!error, disabled: !!disabled });
  const state = indeterminate ? 'mixed' : checked;
  const messageId = `${useId()}-message`;
  const box = (
    <Pressable
      role="checkbox"
      aria-checked={state}
      aria-label={label}
      aria-invalid={!!error}
      aria-describedby={error ? messageId : undefined}
      aria-disabled={disabled}
      accessibilityState={{ checked: state, disabled: !!disabled }}
      onPress={disabled ? undefined : () => { haptics.selection(); onChange(indeterminate || !checked); }}
      className={s.root({ className })}
    >
      <View aria-hidden className={s.box()}>
        {indeterminate ? <Minus size={16} strokeWidth={3} className={s.mark()} />
          : checked ? <Check size={16} strokeWidth={3} className={s.mark()} /> : null}
      </View>
      {hideLabel ? null : <Text className={s.label()}>{label}</Text>}
    </Pressable>
  );
  if (!error) return box;
  return (
    <View className="gap-1">
      {box}
      <Text id={messageId} role="alert" className={FIELD_FACE.message}>{error}</Text>
    </View>
  );
}

// Shared by web and the native targets without their own fork; iOS and
// Android draw the platform control (Checkbox.ios.tsx, Checkbox.android.tsx).
export function Checkbox({ variant, rounded = true, ...props }: CheckboxProps) {
  return variant === 'neon' ? <NeonCheckbox rounded={rounded} {...props} /> : <KitCheckbox {...props} />;
}
