import { useMemo } from 'react';
import { Canvas, Group, Path, Rect, Skia, vec } from 'react-native-skia';
import { useMotion, useMotionValue, type NativeMotionHandle } from 'kinetrell/native';
import { beamLapMotion } from '../motion-recipes/kit-grammar.ts';
import { View } from '../tw';
import { useLayoutSize } from '../use-layout-size';
import { cornerCutPolygon, insetCut } from '../neon/corner-cut';
import { beamWidth, rotorSize, type BeamFrameProps } from './BeamFrame.types';

function polygonPath(points: [number, number][], dx = 0, dy = 0) {
  const builder = Skia.PathBuilder.Make();
  points.forEach(([x, y], i) => (i === 0 ? builder.moveTo(x + dx, y + dy) : builder.lineTo(x + dx, y + dy)));
  return builder.close().build();
}

const STILL = (35 / 180) * Math.PI;

/** The lap angle as a Skia transform. */
function rotation(angle: number) {
  'worklet';
  return [{ rotate: angle }];
}

/**
 * The lap: the beam's angle in radians as a Kinetrell loop (beamLapMotion),
 * read by Skia as a shared value. Native views cannot be clipped to the
 * cut-corner polygon, so a rotating rotor view (the web fork) would spill
 * past the cut; here the rotor is drawn in Skia inside a clip group, with no
 * React render per frame. A still lap holds its start angle.
 */
function useLap(seconds: number, still: boolean, reverse: boolean, start: number): NativeMotionHandle {
  return useMotion(beamLapMotion(seconds * 1000, start, reverse), { autoplay: !still, reducedMotion: 'system' });
}

/**
 * Native: one Skia canvas behind the content draws the depth plate, the
 * track ring, the rotating beam clipped to the frame, and the face. Content
 * sits on top, inset by the track width.
 */
export function BeamFrame({
  children, className, corner = 'bottom-right', cut = 20, borderWidth = 3,
  fill, track, beam, tail, beamB, depthColor, depth = 6,
  variant = 'single', duration = 4, durationB = 6, still = false, radius = 0,
}: BeamFrameProps) {
  const { size, onLayout } = useLayoutSize();
  const { width, height } = size;
  const s = rotorSize(width, height);
  const bar = beamWidth(width, height);
  const cx = width / 2;
  const cy = height / 2;

  const paths = useMemo(() => {
    const c = corner === 'none' ? 0 : cut;
    const k = corner === 'none' ? 'all' : corner;
    const outer = cornerCutPolygon(width, height, c, k);
    const inner = cornerCutPolygon(width - borderWidth * 2, height - borderWidth * 2, insetCut(c, borderWidth), k);
    if (radius > 0) {
      // A radius replaces the cut: every layer is a rounded rect.
      const rr = (x: number, y: number, w: number, h: number, r: number) =>
        Skia.PathBuilder.Make().addRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r)).build();
      const ir = Math.max(0, radius - borderWidth);
      return { outer: rr(0, 0, width, height, radius), depth: rr(depth, depth, width, height, radius), inner: rr(borderWidth, borderWidth, width - borderWidth * 2, height - borderWidth * 2, ir) };
    }
    return { outer: polygonPath(outer), depth: polygonPath(outer, depth, depth), inner: polygonPath(inner, borderWidth, borderWidth) };
  }, [width, height, corner, cut, borderWidth, depth, radius]);

  const lapA = useLap(duration, still, false, STILL);
  const lapB = useLap(durationB, still || variant !== 'dual', true, STILL + Math.PI);
  const transformA = useMotionValue(lapA, 'lap', 'angle', rotation);
  const transformB = useMotionValue(lapB, 'lap', 'angle', rotation);
  // Pulse: brightness follows the lap, dimmest halfway round.
  const pulse = variant === 'pulse';
  const opacityA = useMotionValue(lapA, 'lap', 'angle', (angle) => {
    'worklet';
    return pulse ? 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(angle - STILL)) : 1;
  });

  const top = cy - s / 2;

  return (
    <View className="relative" onLayout={onLayout}>
      {/* Skia surface: Canvas takes a style, not a className. Sized past the frame by the depth plate. Decorative. */}
      <Canvas aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: width + depth, height: height + depth, pointerEvents: 'none' }}>
        {depth > 0 ? <Path path={paths.depth} color={depthColor} /> : null}
        <Path path={paths.outer} color={track} />
        <Group clip={paths.outer}>
          <Group origin={vec(cx, cy)} transform={transformA} opacity={opacityA}>
            <Rect x={cx - bar} y={top} width={bar * 2} height={s / 2} color={tail} />
            <Rect x={cx - bar / 2} y={top} width={bar} height={s / 2} color={beam} />
          </Group>
          {variant === 'dual' && beamB ? (
            <Group origin={vec(cx, cy)} transform={transformB}>
              <Rect x={cx - bar / 2} y={top} width={bar} height={s / 2} color={beamB} />
            </Group>
          ) : null}
        </Group>
        <Path path={paths.inner} color={fill} />
      </Canvas>
      {/* Computed: the inset equals the borderWidth prop. */}
      <View className={className} style={radius > 0 ? { margin: borderWidth, borderRadius: Math.max(0, radius - borderWidth), overflow: 'hidden' } : { margin: borderWidth }}>
        {children}
      </View>
    </View>
  );
}
