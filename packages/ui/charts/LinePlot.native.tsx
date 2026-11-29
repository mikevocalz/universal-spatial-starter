import { useMemo } from 'react';
import { Circle, Group, Rect } from 'react-native-skia';
import { LineGraph, type GraphPoint, type SelectionDotProps } from 'react-native-graph';
import { useMotionTransitionValue } from 'kinetrell/native';
import { brand } from '@acme/theme';
import { withAlpha } from '../neon/colors';
import { View } from '../tw';
import { keylineFor } from './preset-tones';
import type { LinePlotProps } from './LinePlot.types';
import LinePlotSkia from './LinePlot.skia';
import { selectionDotTransition } from '../motion-recipes/kit-grammar.ts';

// react-native-graph only draws its B-spline. Straight and stepped curves use
// the Skia plot, the same drawing web uses.
const SPLINE = new Set(['smooth', 'monotone', 'basis', undefined]);

/** The dot at full size: keyline ring and face radii, and the rule's opacity. */
const RING = 8;
const FACE = 5.5;
const RULE = 0.35;

/**
 * The kit's selection dot for react-native-graph: a solid disc on a
 * keyline ring over a thin rule, the same mark the web plot draws.
 * Everything runs on the UI thread from the graph's shared values.
 */
function KitSelectionDot({ isActive, color, circleX, circleY }: SelectionDotProps) {
    const keyline = keylineFor(color);
    // Each size springs in on the selection-dot spring while the finger is down.
    const ring = useMotionTransitionValue(selectionDotTransition, () => {
      'worklet';
      return isActive.get() ? RING : 0;
    });
    const face = useMotionTransitionValue(selectionDotTransition, () => {
      'worklet';
      return isActive.get() ? FACE : 0;
    });
    const ruleOpacity = useMotionTransitionValue(selectionDotTransition, () => {
      'worklet';
      return isActive.get() ? RULE : 0;
    });
    return (
      <Group>
        {/* The rule: a 1px column centred on the dot, taller than any chart (the canvas clips it). */}
        <Group transform={[{ translateX: -0.5 }]}>
          <Rect x={circleX} y={0} width={1} height={2000} color={brand.white} opacity={ruleOpacity} />
        </Group>
        <Circle cx={circleX} cy={circleY} r={ring} color={keyline} />
        <Circle cx={circleX} cy={circleY} r={face} color={color} />
      </Group>
    );
}

const toPoints = (values: number[]): GraphPoint[] => values.map((value, i) => ({ value, date: new Date(i) }));

/**
 * Native: react-native-graph's AnimatedLineGraph (Skia v3 via the
 * react-native-graph patch in patches/). One graph per layer, all sharing the
 * same x/y range and padding so they line up:
 *   glow halo (optional) < keyline < series line with gradient fill.
 * Only the first series takes the pan gesture; it renders last so it sits on
 * top for touches, and the rest ignore pointer events.
 */
export function LinePlot(props: LinePlotProps) {
  if (!SPLINE.has(props.curve)) return <LinePlotSkia {...props} />;
  return <GraphPlot {...props} />;
}

function GraphPlot({
  series, range, strokeWidth, area, keylines, glow, selectable, indicator, onSelect, reduced, pad,
}: LinePlotProps) {
  const count = series[0]?.values.length ?? 0;
  const graphRange = useMemo(
    () => ({ x: { min: new Date(0), max: new Date(Math.max(1, count - 1)) }, y: range }),
    [count, range],
  );
  const layers = useMemo(() => series.map((s) => ({ ...s, points: toPoints(s.values) })), [series]);

  const common = {
    range: graphRange,
    horizontalPadding: pad,
    verticalPadding: pad,
    panGestureDelay: 0,
  } as const;

  return (
    <View className="absolute inset-0">
      {[...layers].reverse().map((s, ri) => {
        const i = layers.length - 1 - ri;
        const interactive = i === 0;
        return (
          <View key={i} className="absolute inset-0" pointerEvents={interactive ? 'auto' : 'none'}>
            {glow !== 'none' ? (
              <View className="absolute inset-0" pointerEvents="none">
                <LineGraph
                  {...common}
                  animated
                  points={s.points}
                  color={withAlpha(s.color, glow === 'high' ? 0.35 : 0.22)}
                  lineThickness={strokeWidth + (glow === 'low' ? 6 : 10)}
                  // Native graph View: style, the library takes no className.
                  style={{ flex: 1 }}
                />
              </View>
            ) : null}
            {keylines ? (
              <View className="absolute inset-0" pointerEvents="none">
                <LineGraph {...common} animated points={s.points} color={s.keyline} lineThickness={strokeWidth + 4} style={{ flex: 1 }} />
              </View>
            ) : null}
            <LineGraph
              {...common}
              animated
              points={s.points}
              color={s.color}
              lineThickness={strokeWidth}
              gradientFillColors={area ? [withAlpha(s.color, i === 0 ? 0.55 : 0.3), withAlpha(s.color, 0.04)] : undefined}
              enablePanGesture={selectable && interactive}
              enableIndicator={indicator && interactive}
              indicatorPulsating={indicator && interactive && !reduced}
              SelectionDot={interactive ? KitSelectionDot : null}
              onPointSelected={interactive ? (p) => onSelect?.(p.date.getTime()) : undefined}
              onGestureEnd={interactive ? () => onSelect?.(null) : undefined}
              style={{ flex: 1 }}
            />
          </View>
        );
      })}
    </View>
  );
}
