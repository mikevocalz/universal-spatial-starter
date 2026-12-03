import { tv } from 'tailwind-variants';
import { Header, Nav } from './html';
import { View, Text } from './tw';
import { resolveControlTone, toneVariants, type ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

// §9 contextual top bar: presentational, with the leading control (back/menu)
// and the trailing action row (IconButtons) passed in as slots.
//
// Kit look: a raised bar with a `border` bottom edge and the title in the
// display face, `text` ink. Setting `tone` or `preset` opts into the labs
// look: a night bar with a two-step tone cornice along its bottom edge.
const toolbar = /*#__PURE__*/ tv({
  slots: {
    root: 'w-full',
    row: 'h-14 flex-row items-center justify-between gap-2 px-4 md:h-16 md:px-6',
    leading: 'flex-row items-center gap-2',
    title: 'flex-1 font-display text-lg md:text-xl',
    actions: 'flex-row items-center gap-2',
    cornice: 'h-1 w-full',
    plate: 'h-0.5 w-full',
  },
  variants: {
    neon: {
      false: { root: 'border-b border-border bg-surface-raised', title: 'text-text' },
      true: { root: 'bg-ink-950', title: 'text-ink-50' },
    },
    tone: toneVariants((c) => ({ cornice: c.face, plate: c.plate })),
  },
  defaultVariants: { neon: false },
});

export interface ToolbarProps {
  title?: string;
  leading?: React.ReactNode;
  actions?: React.ReactNode;
  /** Labs look: night bar with a cornice in this tone; overrides `preset`. Leave out for the ATELIER face. */
  tone?: ControlTone;
  /** Labs look by preset. Leave out for the ATELIER face. */
  preset?: Preset;
  className?: string;
}

export function Toolbar({ title, leading, actions, tone, preset, className }: ToolbarProps) {
  const neon = tone != null || preset != null;
  const s = toolbar({ neon, tone: neon ? resolveControlTone(tone, preset) : undefined });
  return (
    <Header aria-label={title} className={s.root({ className })}>
      <View className={s.row()}>
        {leading ? <View className={s.leading()}>{leading}</View> : null}
        {title ? (
          <Text numberOfLines={1} className={s.title()}>
            {title}
          </Text>
        ) : (
          <View className="flex-1" />
        )}
        {actions ? <Nav className={s.actions()}>{actions}</Nav> : null}
      </View>
      {neon ? <View aria-hidden className={s.cornice()} /> : null}
      {neon ? <View aria-hidden className={s.plate()} /> : null}
    </Header>
  );
}
