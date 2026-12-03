'use client';

import { beamRotorMotion } from '../motion-recipes/kit-grammar.ts';
import { KineticView, useKineticMotion } from '../motion-recipes/kinetic';
import { View } from '../tw';
import { useLayoutSize } from '../use-layout-size';
import { cornerCutClipPath, insetCut } from '../neon/corner-cut';
import { beamWidth, rotorSize, type BeamFrameProps } from './BeamFrame.types';

/** Where a frozen beam rests: across the top-right corner. */
const STILL_ANGLE = '35deg';

type RotorBox = { position: 'absolute'; left: number; top: number; width: number; height: number };

function SpinningRotor({ box, variant, periodMs, children }: { box: RotorBox; variant: 'spin' | 'back' | 'pulse'; periodMs: number; children: React.ReactNode }) {
  const motion = useKineticMotion(beamRotorMotion(periodMs, variant));
  return (
    <KineticView aria-hidden pointerEvents="none" style={box} motion={motion} target="rotor">
      {children}
    </KineticView>
  );
}

/** A rotor turning once per `periodMs`, or frozen at `startAngle`. */
function Rotor({ box, variant, periodMs, still, startAngle, children }: {
  box: RotorBox;
  variant: 'spin' | 'back' | 'pulse';
  periodMs: number;
  still: boolean;
  startAngle: string;
  children: React.ReactNode;
}) {
  if (still) {
    return (
      <View aria-hidden pointerEvents="none" style={[box, { transform: [{ rotate: startAngle }] }]}>
        {children}
      </View>
    );
  }
  return (
    <SpinningRotor box={box} variant={variant} periodMs={periodMs}>
      {children}
    </SpinningRotor>
  );
}

/**
 * Web: the border track is a clipped ring; behind the face a square rotor,
 * big enough to cover the frame at any angle, spins on a Kinetrell loop
 * (beamRotorMotion). A solid bar runs from the rotor's centre to its edge, so where
 * it crosses the ring it lights a stretch of border that travels around the
 * card. The face sits on top, so only the ring shows the beam. Clip-path
 * keeps the beam inside the cut corner.
 *
 * Inline styles are geometry from the measured size (rotor and bar), colours
 * from props, clip polygons, and the animated rotor style.
 */
export function BeamFrame({
  children, className, corner = 'bottom-right', cut = 20, borderWidth = 3,
  fill, track, beam, tail, beamB, depthColor, depth = 6,
  variant = 'single', duration = 4, durationB = 6, still = false, radius = 0,
}: BeamFrameProps) {
  const { size, onLayout } = useLayoutSize();
  const s = rotorSize(size.width, size.height);
  const bar = beamWidth(size.width, size.height);
  // A radius replaces the cut: rounded layers instead of clip polygons.
  const round = radius > 0;
  const outer = round || corner === 'none' ? undefined : cornerCutClipPath(cut, corner);
  const inner = round || corner === 'none' ? undefined : cornerCutClipPath(insetCut(cut, borderWidth), corner);
  const outerRadius = round ? radius : undefined;
  const innerRadius = round ? Math.max(0, radius - borderWidth) : undefined;
  const rotorBox = { position: 'absolute', left: (size.width - s) / 2, top: (size.height - s) / 2, width: s, height: s } as const;

  const rotor = (color: string, tailColor: string, variant: 'spin' | 'back' | 'pulse', seconds: number, startAngle: string) => (
    <Rotor box={rotorBox} variant={variant} periodMs={seconds * 1000} still={still} startAngle={startAngle}>
      {/* Computed: the tail is a wider, darker bar under the beam; both sized from the measured frame. */}
      <View style={{ position: 'absolute', left: s / 2 - bar, top: 0, width: bar * 2, height: s / 2, backgroundColor: tailColor }} />
      <View style={{ position: 'absolute', left: s / 2 - bar / 2, top: 0, width: bar, height: s / 2, backgroundColor: color }} />
    </Rotor>
  );

  return (
    <View className="relative">
      {depth > 0 ? (
        <View
          aria-hidden
          className="pointer-events-none absolute inset-0"
          // Computed: depth offset, colour and clip polygon from props.
          style={{ transform: [{ translateX: depth }, { translateY: depth }], backgroundColor: depthColor, clipPath: outer, borderRadius: outerRadius } as object}
        />
      ) : null}
      <View
        onLayout={onLayout}
        className="relative overflow-hidden"
        // Computed: track width, colour and clip polygon from props.
        style={{ padding: borderWidth, backgroundColor: track, clipPath: outer, borderRadius: outerRadius } as object}
      >
        {rotor(beam, tail, variant === 'pulse' ? 'pulse' : 'spin', duration, STILL_ANGLE)}
        {variant === 'dual' && beamB ? rotor(beamB, 'transparent', 'back', durationB, '215deg') : null}
        {/* Computed: face colour and inset clip polygon from props. */}
        <View className={`relative ${className ?? ''}`} style={{ backgroundColor: fill, clipPath: inner, borderRadius: innerRadius, overflow: round ? 'hidden' : undefined } as object}>
          {children}
        </View>
      </View>
    </View>
  );
}
