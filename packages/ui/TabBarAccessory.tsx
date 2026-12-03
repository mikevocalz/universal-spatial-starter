import { tv } from 'tailwind-variants';
import { Pressable, View } from './tw';
import { SlideUp } from './motion';
import { CONTROL_TONES, TONE_CLASSES, resolveControlTone, toneVariants, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

// §9 tab-bar accessory: a slot that docks above the tab bar (mini player,
// tonight's rehearsal, download progress). Presentational: content comes in
// as children.
//
// Kit look: a raised slab with a `border` top edge (`default`), or a sunken
// one with a `structure` rule (`accent`), so children colour themselves with
// the text tokens (kit Text does not inherit colour). Setting `color` or
// `preset` opts into the labs look: a night slab with a tone keyline, or a
// solid tone face, where children use `text-ink-50` / `text-silver-300` or
// `TONE_CLASSES[color].onFace`.
const accessory = /*#__PURE__*/ tv({
  slots: {
    root:
      'w-full transition-opacity duration-base motion-reduce:transition-none ' +
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-inset',
    keyline: 'h-1 w-full',
    body: 'w-full flex-row items-center gap-3 px-4 py-2.5',
  },
  variants: {
    neon: { true: { root: 'border-t-2 border-ink-800' }, false: {} },
    tone: {
      default: {},
      accent: {},
    },
    color: toneVariants((c) => ({ keyline: c.face })),
  },
  compoundVariants: [
    { neon: false, tone: 'default', class: { root: 'border-t border-border bg-surface-raised' } },
    { neon: false, tone: 'accent', class: { root: 'border-t-2 border-structure bg-surface-sunken' } },
    { neon: true, tone: 'default', class: { root: 'bg-ink-900' } },
    // The labs accent body is the tone face.
    ...CONTROL_TONES.map((color) => ({
      neon: true, tone: 'accent' as const, color, class: { body: TONE_CLASSES[color].face },
    })),
  ],
  defaultVariants: { tone: 'default', neon: false },
});

export interface TabBarAccessoryProps {
  children: React.ReactNode;
  onPress?: () => void;
  /** default: raised slab. accent: sunken slab under a `structure` rule (labs: a solid tone face). */
  tone?: 'default' | 'accent';
  /** Labs look: keyline / face colour; overrides `preset`. Leave out for the ATELIER face. */
  color?: ControlTone;
  /** Labs look by preset. Leave out for the ATELIER face. */
  preset?: Preset;
  className?: string;
  'aria-label'?: string;
}

export function TabBarAccessory({ children, onPress, tone, color, preset, className, ...a11y }: TabBarAccessoryProps) {
  const neon = color != null || preset != null;
  const s = accessory({ tone, neon, color: neon ? resolveControlTone(color, preset) : undefined });
  const inner = (
    <>
      {neon ? <View aria-hidden className={s.keyline()} /> : null}
      <View className={s.body()}>{children}</View>
    </>
  );
  if (onPress) {
    return (
      <SlideUp>
        <Pressable role="button" onPress={onPress} className={s.root({ className })} {...a11y}>
          {inner}
        </Pressable>
      </SlideUp>
    );
  }
  return (
    <SlideUp className={s.root({ className })} {...a11y}>
      {inner}
    </SlideUp>
  );
}
