'use client';
import { tv } from 'tailwind-variants';
import { useReducedMotion } from '../backgrounds/use-reduced-motion';
import type { NeonColorInput } from '../neon/colors';
import { toneClasses, type Tone } from '../preset/tones';
import type { Preset } from '../preset/presets';
import { View } from '../tw';
import { arrowFillTransition, arrowMarchDelay, arrowMarchMotion } from '../motion-recipes/kit-grammar.ts';
import { KineticView, useKineticMotion, useKineticTransition, type KineticViewProps } from '../motion-recipes/kinetic';
import { clampInt, isIndeterminate, litCount, progressFraction } from './progress-model';
import { ProgressRoot } from './progress-root';

type CellProps = Omit<KineticViewProps, 'motion' | 'target' | 'transition'> & {
  /** march: the indeterminate wave; still: indeterminate under reduced motion; lit and dim: the value fill. */
  mode: 'march' | 'still' | 'lit' | 'dim';
  speedMs: number;
  delayMs: number;
};

/** Chevron at rest; lit ones are full, the rest dim. */
const DIM = 0.22;

function MarchingCell({ speedMs, delayMs, ...props }: Omit<CellProps, 'mode'>) {
  const motion = useKineticMotion(arrowMarchMotion(speedMs), { delayMs });
  return <KineticView {...props} motion={motion} target="cell" />;
}

function FillCell({ lit, ...props }: Omit<CellProps, 'mode' | 'speedMs' | 'delayMs'> & { lit: boolean }) {
  const transition = useKineticTransition(arrowFillTransition, { opacity: lit ? 1 : DIM });
  return <KineticView {...props} transition={transition} />;
}

function ArrowCell({ mode, speedMs, delayMs, style, ...props }: CellProps) {
  if (mode === 'march') return <MarchingCell {...props} style={style} speedMs={speedMs} delayMs={delayMs} />;
  if (mode === 'still') return <KineticView {...props} style={style} />;
  return <FillCell {...props} style={style} lit={mode === 'lit'} />;
}

/**
 * A subway direction strip: solid chevrons on a route-coloured bar that light
 * in sequence. Ported from NeonBlade UI's ArrowLoader (MIT, see
 * THIRD-PARTY-NOTICES.md); the stroked SVG arrows became solid chevrons.
 */
export interface ArrowLoaderProps {
  /** Brand token or NeonBlade preset; overrides the preset colour. */
  color?: NeonColorInput | Tone;
  /** Strip height in px. Default 24. */
  height?: number;
  /** Width of one chevron in px. Default 0.7 of the height. */
  arrowSize?: number;
  /** Chevron bar thickness in px. Default a sixth of the height. */
  thickness?: number;
  /** One lap of the lit wave in ms; lower is faster. Default 900. */
  speed?: number;
  /** Chevrons along the strip, 3-24. Default 10. */
  count?: number;
  /** Arrow direction. Default right (uptown-bound reads left to right). */
  direction?: 'right' | 'left';
  /** Route colour and line. Default amber. */
  preset?: Preset;
  /** Optional value: chevrons light up to the value. Unset loops. */
  value?: number;
  max?: number;
  indeterminate?: boolean;
  /** What is loading, for screen readers. Default "Loading". */
  accessibilityLabel?: string;
  className?: string;
}

const strip = /*#__PURE__*/ tv({
  slots: {
    root: 'w-full flex-row items-center justify-around overflow-hidden rounded-full border-2 px-2',
    cell: 'items-center justify-center',
    arm: 'absolute rounded-full',
  },
});

export function ArrowLoader({
  color,
  height = 24,
  arrowSize,
  thickness,
  speed = 900,
  count,
  direction = 'right',
  preset = 'amber',
  value,
  max = 100,
  indeterminate,
  accessibilityLabel = 'Loading',
  className,
}: ArrowLoaderProps) {
  const reduced = useReducedMotion();
  const tone = toneClasses(preset, color);
  const s = strip();
  const n = clampInt(count, 3, 24, 10);
  const busy = isIndeterminate(value, indeterminate);
  const lit = busy ? n : litCount(progressFraction(value, max), n);
  const size = Math.max(4, arrowSize ?? Math.round(height * 0.7));
  const bar = Math.max(2, thickness ?? Math.round(height / 6));
  // A chevron is two bars at +/-45deg, offset up and down by ~arm/(2*sqrt2)
  // so their outer ends meet at the tip.
  const arm = Math.round(size * 0.78);
  const flip = direction === 'left' ? -1 : 1;
  const order = (i: number) => (direction === 'left' ? n - 1 - i : i);

  return (
    <ProgressRoot
      value={value}
      max={max}
      indeterminate={indeterminate}
      label={accessibilityLabel}
      className={s.root({ className: `${tone.face} ${tone.keyline}` })}
      // Strip height is a px prop.
      style={{ height }}
    >
      {Array.from({ length: n }, (_, i) => {
        const on = order(i) < lit;
        return (
          <ArrowCell
            key={i}
            aria-hidden
            className={s.cell()}
            // Cell size is computed from props.
            style={{ width: size, height: size }}
            mode={busy ? (reduced ? 'still' : 'march') : on ? 'lit' : 'dim'}
            speedMs={speed}
            delayMs={arrowMarchDelay(order(i), n, speed)}
          >
            {[-1, 1].map((sign) => (
              <View
                key={sign}
                className={s.arm({ className: tone.face === 'bg-ink-50' ? 'bg-ink-950' : 'bg-ink-50' })}
                // Chevron arm geometry is computed from arrowSize and thickness.
                style={{
                  width: arm,
                  height: bar,
                  transform: [
                    { translateY: sign * arm * 0.33 },
                    { rotate: `${-sign * 45 * flip}deg` },
                  ],
                }}
              />
            ))}
          </ArrowCell>
        );
      })}
    </ProgressRoot>
  );
}
