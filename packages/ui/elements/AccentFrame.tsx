'use client';
import type { ReactNode } from 'react';
import { tv } from 'tailwind-variants';
import { useReducedMotion } from '../backgrounds/use-reduced-motion';
import type { NeonColorInput } from '../neon/colors';
import { frameArmTransition, frameFlickerMotion, framePulseMotion } from '../motion-recipes/kit-grammar.ts';
import { KineticView, useKineticMotion, useKineticTransition } from '../motion-recipes/kinetic';
import { View } from '../tw';
import { useInstanceStore, useStore } from '../use-instance-store';
import { resolveAccent, resolveTone, TONE_CLASSES, type Tone } from '../preset/tones';
import type { Preset } from '../preset/presets';
import { cornerPieces, type Corner, type CornerStyle } from './accent-frame-model';

export type AccentFrameHoverEffect = 'expand' | 'glow' | 'pulse' | 'flicker' | 'none';
export type { CornerStyle };

/**
 * Corner accents built like the tops of buildings: stepped setbacks, or a
 * heavy cornice with dentils underneath. Ported from NeonBlade UI's
 * AccentFrame (MIT, see THIRD-PARTY-NOTICES.md), keeping its props; the thin
 * neon brackets became solid stacked blocks.
 */
export interface AccentFrameProps {
  children?: ReactNode;
  /** Primary corners (top-left, and bottom-left in quad). Defaults to the preset tone. */
  color?: NeonColorInput | Tone;
  /** The opposite pair. Defaults to the preset accent. */
  colorB?: NeonColorInput | Tone;
  /** Arm length in px. Default 28. */
  cornerLength?: number;
  /** Block thickness in px. Default 5. */
  cornerThickness?: number;
  /** Arm length while hovered with hoverEffect="expand". Default 48. */
  hoverLength?: number;
  /** Hover transition in ms. Default 300. */
  transitionDuration?: number;
  /**
   * setback: two stepped tiers, a Deco tower's shoulders.
   * cornice: a heavy cap with dentils.
   * square: one solid L.
   * Default setback.
   */
  cornerStyle?: CornerStyle;
  /** duo: top-left and bottom-right. quad: all four. Default duo. */
  mode?: 'duo' | 'quad';
  /** What happens on pointer hover. Default expand. */
  hoverEffect?: AccentFrameHoverEffect;
  /** Glow strength for glow and pulse. Default medium. */
  glowIntensity?: 'low' | 'medium' | 'high';
  /** Run the hover effect all the time. Default false. */
  animated?: boolean;
  /** Fill inside the frame. Default none. */
  bgVariant?: 'none' | 'subtle' | 'solid';
  /** Default amber. */
  preset?: Preset;
  className?: string;
}

const frame = /*#__PURE__*/ tv({
  slots: {
    root: 'relative px-6 py-4',
    corner: 'absolute',
    piece: 'absolute',
    content: 'relative z-10',
  },
  variants: {
    bg: {
      none: {},
      subtle: { root: 'bg-ink-900/50' },
      solid: { root: 'bg-ink-950' },
    },
  },
});

interface HoverState {
  hovered: boolean;
}

/** Plays the hover loop (pulse or flicker) over a corner's pieces. */
function CornerLoop({ kind, children }: { kind: 'pulse' | 'flicker'; children: ReactNode }) {
  const motion = useKineticMotion(kind === 'pulse' ? framePulseMotion : frameFlickerMotion);
  return (
    <KineticView motion={motion} target="arm" className="absolute inset-0">
      {children}
    </KineticView>
  );
}

/** One corner: its arm length follows hover through the frame's transition. */
function FrameCorner({
  className, position, length, durationMs, loop, children,
}: {
  className: string;
  position: Record<string, number>;
  length: number;
  durationMs: number;
  loop: 'pulse' | 'flicker' | null;
  children: ReactNode;
}) {
  const arm = useKineticTransition(frameArmTransition(durationMs), { width: length, height: length });
  return (
    <KineticView aria-hidden pointerEvents="none" className={className} style={position} transition={arm}>
      {loop ? <CornerLoop kind={loop}>{children}</CornerLoop> : children}
    </KineticView>
  );
}

export function AccentFrame({
  children,
  color,
  colorB,
  cornerLength = 28,
  cornerThickness = 5,
  hoverLength = 48,
  transitionDuration = 300,
  cornerStyle = 'setback',
  mode = 'duo',
  hoverEffect = 'expand',
  glowIntensity = 'medium',
  animated = false,
  bgVariant = 'none',
  preset = 'amber',
  className,
}: AccentFrameProps) {
  const reduced = useReducedMotion();
  const store = useInstanceStore<HoverState>(() => ({ hovered: false }));
  const hovered = useStore(store, (st) => st.hovered);
  const active = animated || hovered;
  const s = frame({ bg: bgVariant });

  const toneA = resolveTone(preset, color);
  const toneB = colorB !== undefined ? resolveTone(preset, colorB) : resolveAccent(preset, toneA);
  const corners: Corner[] = mode === 'quad' ? ['tl', 'tr', 'br', 'bl'] : ['tl', 'br'];
  const t = Math.max(2, cornerThickness);
  const length = hoverEffect === 'expand' && active ? hoverLength : cornerLength;
  const glowing = active && (hoverEffect === 'glow' || hoverEffect === 'pulse');
  const loop = !active || reduced ? null : hoverEffect === 'pulse' ? 'pulse' : hoverEffect === 'flicker' ? 'flicker' : null;
  const glowClass = glowIntensity === 'low' ? 'shadow-card' : glowIntensity === 'high' ? 'shadow-overlay' : '';

  // Pointer hover only; touch screens never fire these, and the frame stays at rest.
  const hoverHandlers = {
    onPointerEnter: () => store.setState({ hovered: true }),
    onPointerLeave: () => store.setState({ hovered: false }),
  };

  return (
    <View className={s.root({ className })} {...(hoverHandlers as object)}>
      {corners.map((corner) => {
        const tone = TONE_CLASSES[corner === 'tl' || corner === 'bl' ? toneA : toneB];
        const [v, h] = corner === 'tl' ? ['top', 'left'] : corner === 'tr' ? ['top', 'right'] : corner === 'br' ? ['bottom', 'right'] : ['bottom', 'left'];
        return (
          <FrameCorner
            key={corner}
            className={s.corner()}
            // Position comes from the thickness prop; the arm length transitions on hover.
            position={{ [v]: -t / 2, [h]: -t / 2 }}
            length={length}
            durationMs={transitionDuration}
            loop={loop}
          >
            {cornerPieces(cornerStyle, t).map((p, i) => (
              <View
                key={i}
                className={s.piece({
                  className: `${p.shade === 'face' ? tone.face : p.shade === 'side' ? tone.side : tone.top} ${glowing && p.shade === 'face' ? `${tone.glow} ${glowClass}` : ''}`,
                })}
                // Piece geometry is computed from the corner thickness (and arm %).
                style={{
                  [v]: p.y,
                  [h]: p.x,
                  width: p.width,
                  height: p.height,
                }}
              />
            ))}
          </FrameCorner>
        );
      })}
      <View className={s.content()}>{children}</View>
    </View>
  );
}
