import { tv } from 'tailwind-variants';
import { NIGHT_SCHEME } from './NightScope';
import { toneVariants, type ControlTone, type ToneClasses } from './preset/tones';

/**
 * The kit's drop well, shared by the web and native DropZone forks: a sunken
 * well at the media radius behind a dashed `border-strong` edge, the glyph
 * quiet on a raised tile. Hover (web) firms the edge to solid; a drag over
 * the zone (`active`) makes it solid in `accent` and lifts the floor to the
 * raised surface. Setting `preset` or `tone` opts into the labs look: a night
 * well behind a dashed tone border, a solid tone glyph tile and the tone's
 * glow while a drag is over it.
 */
export const dropZone = /*#__PURE__*/ tv({
  slots: {
    root:
      'items-center justify-center gap-3 rounded-media border-2 border-dashed p-8 md:p-10 ' +
      'transition-all duration-base hover:border-solid motion-reduce:transition-none',
    tile:
      'h-16 w-16 items-center justify-center rounded-control border-2 transition-transform duration-base motion-reduce:transition-none',
    title: 'text-center font-display text-base tracking-wide md:text-lg',
    description: 'max-w-content-form text-center text-sm md:text-base',
    glyph: '',
  },
  variants: {
    neon: {
      false: {
        root: 'border-border-strong bg-surface-sunken',
        tile: 'border-border bg-surface-raised',
        title: 'text-text',
        description: 'text-text-muted',
        glyph: 'text-text-muted',
      },
      true: {
        root: `${NIGHT_SCHEME} bg-ink-950`,
        title: 'text-ink-50',
        description: 'text-silver-300',
      },
    },
    tone: toneVariants((c) => ({ root: c.controlBorder, tile: `${c.face} ${c.controlKeyline}`, glyph: c.onFace })),
    active: {
      true: { root: 'border-solid', tile: '-translate-y-1 motion-reduce:translate-y-0' },
    },
  },
  compoundVariants: [
    { neon: false, active: true, class: { root: 'border-accent bg-surface-raised' } },
    { neon: true, active: true, class: { root: 'bg-ink-900' } },
    // The accent glow appears only while a drag is over a labs zone.
    ...(Object.entries(toneVariants((c) => c)) as [ControlTone, ToneClasses][]).map(([tone, c]) => ({
      neon: true, tone, active: true, class: { root: c.glow },
    })),
  ],
  defaultVariants: { neon: false },
});
