'use client';
import { tv } from 'tailwind-variants/config';
import { useReducedMotion } from './backgrounds/use-reduced-motion';
import { TONE_CLASSES, resolveTone, type Tone } from './preset/tones';
import type { Preset } from './preset/presets';
import type { NeonColorInput } from './neon/colors';
import { dotFlickerMotion, dotPulseMotion } from './motion-recipes/kit-grammar.ts';
import { KineticView, useKineticMotion } from './motion-recipes/kinetic';
import { View, Text } from './tw';
import { badgeLegacyLook, type LegacyBadgeTone } from './surface-look';
import { TYPE_SCALE_TV } from './type-scale';

/**
 * The kit's status badge: softly rounded, never a pill, a 1px edge and
 * caption type. md takes the control radius; xs and sm (20 and 24px tall)
 * take `rounded-sm`, because 8px on a 20px chip draws a pill. A badge is
 * a label, not a control, so it takes no focus ring
 * and no accent: accent is selection and focus only (UI pass decision 4).
 */
const kit = /*#__PURE__*/ tv({
  slots: {
    root: 'self-start',
    face: 'flex-row items-center border',
    label: 'font-sans leading-none',
    // A square dot, not a circle: round dots belong to the StatusDot pattern (decision 2).
    dot: 'rounded-xs',
  },
  variants: {
    size: {
      // Chip text never drops under the 13 pt type-caption floor (docs/DESIGN_SYSTEM.md
      // "Type"); xs and sm differ in padding, not in type size.
      xs: { face: 'gap-1 rounded-sm px-1.5 py-0.5', label: 'text-type-caption leading-none', dot: 'h-1.5 w-1.5' },
      sm: { face: 'gap-1.5 rounded-sm px-2 py-1', label: 'text-type-caption leading-none', dot: 'h-2 w-2' },
      md: { face: 'gap-2 rounded-control px-3 py-1.5', label: 'text-sm leading-none', dot: 'h-2.5 w-2.5' },
    },
    tone: {
      neutral: { face: 'border-border bg-surface-sunken', label: 'text-text-secondary', dot: 'bg-text-secondary' },
      primary: { face: 'border-primary bg-primary', label: 'text-on-primary', dot: 'bg-on-primary' },
      // Accent is reserved for selection, so an `accent` badge is the outline chip.
      accent: { face: 'border-border-strong bg-transparent', label: 'text-text', dot: 'bg-text' },
      success: { face: 'border-success bg-success', label: 'text-on-success', dot: 'bg-on-success' },
      info: { face: 'border-info bg-info', label: 'text-on-info', dot: 'bg-on-info' },
      inverse: { face: 'border-text bg-text', label: 'text-text-inverse', dot: 'bg-text-inverse' },
      danger: { face: 'border-danger bg-danger', label: 'text-on-danger', dot: 'bg-on-danger' },
    },
  },
}, TYPE_SCALE_TV);

/**
 * Labs only (`variant="neon"`, UI pass decision 1): the chunky sports-badge
 * chip. Solid face, night keyline, a depth plate stepped down and right,
 * display type. Ported from NeonBlade UI's Badge (MIT, see
 * THIRD-PARTY-NOTICES.md); NeonBlade's own `variant` (solid/outline/ghost) is
 * `fill` here.
 */
const neon = /*#__PURE__*/ tv({
  slots: {
    root: 'relative self-start',
    plate: 'absolute inset-0 translate-x-0.5 translate-y-0.5 rounded-xs',
    face: 'relative flex-row items-center rounded-xs border-2',
    label: 'font-display leading-none',
    dot: 'rounded-xs',
  },
  variants: {
    size: {
      xs: { root: 'mb-0.5 mr-0.5', face: 'gap-1 px-1.5 py-0.5', label: 'text-type-caption leading-none', dot: 'h-1.5 w-1.5' },
      sm: { root: 'mb-0.5 mr-0.5', face: 'gap-1.5 px-2 py-1', label: 'text-type-caption leading-none', dot: 'h-2 w-2' },
      md: { root: 'mb-1 mr-1', plate: 'translate-x-1 translate-y-1', face: 'gap-2 px-3 py-1.5', label: 'text-sm leading-none', dot: 'h-2.5 w-2.5' },
    },
  },
}, TYPE_SCALE_TV);

export type BadgeNeonFill = 'solid' | 'outline' | 'ghost';
export type BadgeDot = 'none' | 'solid' | 'pulse' | 'flicker';

export interface BadgeProps {
  label: string;
  className?: string;
  /** `default` is the kit badge. `neon` is the labs sports chip, the only look that reads `preset`, `color`, `fill` and `glow`. */
  variant?: 'default' | 'neon';
  /**
   * Kit: the status colour. neutral (default) is secondary text on the
   * sunken surface; primary an ink chip; success, info and danger their
   * status fills; inverse a `text` chip; accent the outline chip, since
   * accent is reserved for selection. Neon: mapped onto a brand tone
   * (primary follows the preset, accent royal, success leaf, info carolina,
   * danger apple, inverse white); `color` wins over it.
   */
  tone?: LegacyBadgeTone;
  /** Neon only. Colour by preset. Default amber (orange). */
  preset?: Preset;
  /** Neon only. A brand token or NeonBlade preset; overrides `tone` and the preset. */
  color?: NeonColorInput | Tone;
  /** Neon only. Solid face, outline (night face, tone border and text), or ghost (tinted). Default solid, or the legacy tone's fill. */
  fill?: BadgeNeonFill;
  /** Default sm. */
  size?: 'xs' | 'sm' | 'md';
  /** A status light before the label. Default none. */
  dot?: BadgeDot;
  /** Neon only. Accent glow. Default false. */
  glow?: boolean;
}

/** The status light's breath or flicker loop. */
function StatusLight({ kind, className }: { kind: 'pulse' | 'flicker'; className: string }) {
  const motion = useKineticMotion(kind === 'pulse' ? dotPulseMotion : dotFlickerMotion);
  return <KineticView aria-hidden motion={motion} target="light" className={className} />;
}

export function Badge({
  label,
  className,
  variant = 'default',
  tone,
  preset = 'amber',
  color,
  fill: fillProp,
  size = 'sm',
  dot = 'none',
  glow = false,
}: BadgeProps) {
  const reduced = useReducedMotion();
  const light = (dotClass: string) =>
    dot === 'none' ? null : dot === 'solid' || reduced ? (
      <View aria-hidden className={dotClass} />
    ) : (
      <StatusLight kind={dot} className={dotClass} />
    );

  if (variant !== 'neon') {
    const s = kit({ size, tone: tone ?? 'neutral' });
    return (
      <View className={s.root({ className })}>
        <View className={s.face()}>
          {light(s.dot())}
          <Text className={s.label()}>{label}</Text>
        </View>
      </View>
    );
  }

  const legacy = tone ? badgeLegacyLook(tone) : undefined;
  const fill = fillProp ?? legacy?.fill ?? 'solid';
  const pick = color ?? (legacy && legacy.tone !== 'preset' ? legacy.tone : undefined);
  const toneName = resolveTone(preset, pick);
  const t = TONE_CLASSES[toneName];
  const s = neon({ size });
  const face =
    fill === 'solid'
      ? `${t.face} border-ink-950`
      : fill === 'outline'
        ? `bg-ink-950 ${t.border}`
        : `${t.shadow} ${t.keyline}`;
  // Chip labels are 10-14px, so they need 4.5:1: white on apple-500 is 3.96:1,
  // night on apple-500 is 4.83:1, so the apple chip takes night text.
  const on = toneName === 'apple' ? 'text-ink-950' : t.on;
  const text = fill === 'solid' ? on : t.text;
  const dotFill = fill === 'solid' ? (on === 'text-ink-50' ? 'bg-ink-50' : 'bg-ink-950') : t.face;

  return (
    <View className={s.root({ className })}>
      {fill === 'solid' ? <View aria-hidden className={s.plate({ className: t.side })} /> : null}
      <View className={s.face({ className: `${face} ${glow ? t.glow : ''}` })}>
        {light(s.dot({ className: dotFill }))}
        <Text className={s.label({ className: text })}>{label}</Text>
      </View>
    </View>
  );
}
