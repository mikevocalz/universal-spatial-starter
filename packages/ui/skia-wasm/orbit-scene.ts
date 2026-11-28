import type { Skia } from 'skia-wasm';
import type { SkiaWasmScene } from './types';

// Theme hexes (packages/theme/theme.css). skia-wasm takes CSS colors, not tokens.
const INK_950 = '#00041C';
const ROYAL_300 = '#80ACFC';
const ROYAL_500 = '#0058F8';
const CAROLINA_400 = '#78BEF4';
const ORANGE_500 = '#FC7C00';

/** Length of the comet trail, in radians. */
const TRAIL = Math.PI * 0.6;

export interface OrbitSceneParams {
  /** Revolutions per second of the orbiting body. */
  speed: number;
}

/**
 * The Immersive route's idle orbit stage, drawn by Skia Graphite: two orbit
 * rings, a comet trail swept along the outer ring, and the core. Same layout
 * as the view-based fallback in ImmersiveScreen.
 */
export function orbitScene(sk: Skia): SkiaWasmScene<OrbitSceneParams> {
  const outerRing = sk.paint({ color: 'rgb(0 88 248 / 0.35)', style: 'stroke', strokeWidth: 1.5 });
  const innerRing = sk.paint({ color: 'rgb(120 190 244 / 0.45)', style: 'stroke', strokeWidth: 1.5 });
  const core = sk.paint({ color: ROYAL_500, maskFilter: sk.maskFilter.blur(18) });
  const coreFace = sk.paint({ color: ROYAL_300 });
  const body = sk.paint({ color: ORANGE_500 });
  // Butt caps: a round cap reaches past angle 0, where the sweep gradient
  // clamps to its last (opaque) colour and leaves a dot at the tail.
  const trail = sk.paint({ style: 'stroke', strokeWidth: 4, strokeCap: 'butt' });

  return {
    draw(canvas, frame, { speed }) {
      const { width, height, time } = frame;
      const cx = width / 2;
      const cy = height / 2;
      const outer = Math.min(width, height) * 0.4;
      const inner = Math.min(width, height) * 0.275;
      const angle = time * speed * Math.PI * 2 - Math.PI / 2;

      canvas.clear(INK_950);
      canvas.drawCircle(cx, cy, outer, outerRing);
      canvas.drawCircle(cx, cy, inner, innerRing);

      // The trail fades from transparent to the body's colour behind it. The
      // gradient spans a fixed arc from 0 and the canvas turns it into place,
      // so its angles never leave [0, 2π).
      const shader = sk.sweepGradient({
        center: [cx, cy],
        colors: ['rgb(120 190 244 / 0)', CAROLINA_400],
        startAngle: 0,
        endAngle: TRAIL,
        // Anti-aliased edge pixels just below angle 0 wrap to 2π, past the
        // gradient's end; decal keeps them transparent instead of clamping
        // them to the opaque end colour.
        tileMode: 'decal',
      });
      trail.shader = shader;
      shader.dispose(); // the paint keeps its own reference
      canvas.save();
      canvas.rotate(angle - TRAIL, cx, cy);
      canvas.drawArc(cx - outer, cy - outer, outer * 2, outer * 2, 0, TRAIL, false, trail);
      canvas.restore();

      canvas.drawRoundedRect(cx - 32, cy - 32, 64, 64, 4, core);
      canvas.drawRect(cx - 16, cy - 16, 32, 32, coreFace);
      canvas.drawCircle(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer, 7, body);
    },
    dispose() {
      for (const paint of [outerRing, innerRing, core, coreFace, body, trail]) paint.dispose();
    },
  };
}
