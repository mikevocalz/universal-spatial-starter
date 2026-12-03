'use client';
import { tv } from 'tailwind-variants';
import { haptics } from './haptics';
import { Pressable, View } from './tw';
import { Text } from './Text';
import { NeonSwitch } from './cards/NeonSwitch';
import { FOCUS_RING } from './control-look';
import { switchThumbTransition } from './motion-recipes/kit-grammar.ts';
import { KineticView, useKineticTransition } from './motion-recipes/kinetic';
import type { SwitchProps } from './Switch.types';

const kitSwitch = /*#__PURE__*/ tv({
  slots: {
    root: `min-h-11 w-full flex-row items-center justify-between gap-3 rounded-control ${FOCUS_RING}`,
    label: 'min-w-0 flex-1 font-sans text-base text-text',
    track: 'relative h-8 w-14 shrink-0 justify-center rounded-full border-2 transition-colors duration-base motion-reduce:transition-none',
    thumb: 'h-6 w-6 rounded-full',
  },
  variants: {
    value: {
      true: { track: 'border-accent bg-accent', thumb: 'bg-on-accent' },
      false: { track: 'border-border-strong bg-surface-sunken', thumb: 'bg-text-muted' },
    },
    disabled: {
      true: { root: 'cursor-not-allowed', label: 'text-text-muted', track: 'border-border bg-surface-sunken', thumb: 'bg-border-strong' },
    },
  },
});

/** Thumb travel inside the 56px track: 2px inset each side, 24px thumb, 2px borders. */
const ON_X = 26;
const OFF_X = 2;

/**
 * The kit switch: the whole row (label and track) is one pressable with the
 * switch role, so the target is at least 44px tall and the label is its
 * name. The round track fills with `accent`, the selection colour, when on;
 * off is a sunken track under a `border-strong` edge. The thumb slide is a
 * Kinetrell transition, instant under reduced motion.
 */
function KitSwitch({ value, onChange, label, disabled, className }: SwitchProps) {
  const thumb = useKineticTransition(switchThumbTransition, { x: value ? ON_X : OFF_X });
  const s = kitSwitch({ value, disabled: !!disabled });
  return (
    <Pressable
      role="switch"
      aria-checked={value}
      aria-label={label}
      aria-disabled={disabled}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        if (disabled) return;
        haptics.selection();
        onChange(!value);
      }}
      className={s.root({ className })}
    >
      <Text className={s.label()}>{label}</Text>
      <View aria-hidden className={s.track()}>
        <KineticView transition={thumb}>
          <View className={s.thumb()} />
        </KineticView>
      </View>
    </Pressable>
  );
}

// Shared by web and the native targets without their own fork; iOS and
// Android render the platform switch (Switch.ios.tsx, Switch.android.tsx).
export function Switch({ variant, rounded = true, ...props }: SwitchProps) {
  return variant === 'neon' ? <NeonSwitch rounded={rounded} {...props} /> : <KitSwitch {...props} />;
}
