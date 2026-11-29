'use client';
import { neonColor } from '../neon/colors';
import { neonTextGlow } from '../neon/glow';
import { useReducedMotion } from '../backgrounds/use-reduced-motion';
import { Text as TWText, View } from '../tw';
import { useHot } from './hover';
import { kineticMotion } from '@acme/theme';
import { glitchMotion } from '../motion-recipes/grammar.ts';
import { KineticView, useKineticMotion } from '../motion-recipes/kinetic';
import { GLOW_RADIUS, type EffectTextProps, type GlitchIntensity, type GlitchSpeed } from './types';

const OFFSET: Record<GlitchIntensity, number> = { subtle: 1, normal: 2, heavy: 4, chaos: 6 };
const { duration } = kineticMotion.kit;
const DURATION: Record<GlitchSpeed, number> = {
  slow: duration.glitchSlow,
  normal: duration.glitchNormal,
  fast: duration.glitchFast,
  frenzy: duration.glitchFrenzy,
};

/** One colour layer slipping and holding (glitchMotion), paused while the text is not hot. */
function GlitchLayer({
  sign, intensity, speed, playing, still, children,
}: {
  sign: 1 | -1;
  intensity: GlitchIntensity;
  speed: GlitchSpeed;
  playing: boolean;
  still: boolean;
  children: React.ReactNode;
}) {
  const o = OFFSET[intensity];
  const motion = useKineticMotion(glitchMotion(DURATION[speed], o, sign, intensity === 'chaos'), { playing });
  return (
    <View aria-hidden className="absolute inset-0">
      {/* At rest the layer sits offset by the intensity; the motion starts from there. */}
      <KineticView motion={still ? undefined : motion} target="layer" style={{ transform: [{ translateX: sign * -o }] }}>
        {children}
      </KineticView>
    </View>
  );
}

/**
 * NeonBlade's GlitchText, printed rather than projected: two solid copies in
 * colorA and colorB sit misregistered behind a solid face and jump in bursts
 * (a Kinetrell motion, web and native). Hover mode plays while hovered
 * or a finger is down. Reduced motion keeps the static misprint and never
 * animates. The copies are hidden from assistive tech.
 */
export function GlitchText({
  children,
  className,
  accessibilityLabel,
  mode = 'hover',
  colorA = 'pink',
  colorB = 'cyan',
  intensity = 'normal',
  speed = 'normal',
  colors,
  glowColor,
  glowIntensity = 'none',
}: EffectTextProps) {
  const reduced = useReducedMotion();
  const { hot, handlers } = useHot();
  const face = neonColor(Array.isArray(colors) ? colors[0] ?? 'white' : colors ?? 'white').base;
  const a = neonColor(colorA).base;
  const b = neonColor(colorB).base;
  const playing = !reduced && (mode === 'active' || hot);
  const glow = GLOW_RADIUS[glowIntensity];

  const layer = (color: string, sign: 1 | -1) => (
    <GlitchLayer sign={sign} intensity={intensity} speed={speed} playing={playing} still={reduced}>
      {/* Layer colour is a runtime prop. */}
      <TWText className={className} style={{ color }}>
        {children}
      </TWText>
    </GlitchLayer>
  );

  return (
    <View className="relative self-start" aria-label={accessibilityLabel} {...handlers}>
      {layer(a, 1)}
      {layer(b, -1)}
      {/* Face colour and glow are runtime props. */}
      <TWText className={className} style={{ color: face, ...(glow ? neonTextGlow(glowColor ?? face, glow) : null) }}>
        {children}
      </TWText>
    </View>
  );
}
