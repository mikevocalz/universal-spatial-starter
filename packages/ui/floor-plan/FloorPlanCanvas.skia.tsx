'use client';
import '../rn-globals-shim';

import { useMemo } from 'react';
import { Blur, Canvas, Group, LinearGradient, Paint, Path, Rect, Skia, vec } from 'react-native-skia';
import type { FloorPlanCanvasProps } from './types';

/** Grid lines every `gridMm`, as one path so the grid is a single draw. */
function gridPath(widthMm: number, depthMm: number, gridMm: number, scale: number) {
  const b = Skia.PathBuilder.Make();
  for (let x = gridMm; x < widthMm; x += gridMm) b.moveTo(x * scale, 0).lineTo(x * scale, depthMm * scale);
  for (let y = gridMm; y < depthMm; y += gridMm) b.moveTo(0, y * scale).lineTo(widthMm * scale, y * scale);
  return b.detach();
}

/**
 * A room drawn from above: floor, a grid every `gridMm`, walls, and each
 * piece's footprint turned about its centre. Selected pieces fill with the
 * accent; pieces that overlap another are outlined in the danger colour.
 * Drawing only: the caller owns touch and keyboard input.
 */
export default function FloorPlanCanvas({ roomWidthMm, roomDepthMm, gridMm = 500, pieces, width, colors, light = null }: FloorPlanCanvasProps) {
  const scale = width / roomWidthMm;
  const height = roomDepthMm * scale;
  const grid = useMemo(() => gridPath(roomWidthMm, roomDepthMm, gridMm, scale), [roomWidthMm, roomDepthMm, gridMm, scale]);
  const wall = Math.max(2, Math.round(scale * 120));
  return (
    <Canvas style={{ width, height }}>
      <Rect x={0} y={0} width={width} height={height} color={colors.floor} />
      <Path path={grid} style="stroke" strokeWidth={1} color={colors.grid} />
      {light ? (
        <>
          {/* Daylight from the window wall (the bottom edge), fading toward the back wall. */}
          <Rect x={0} y={0} width={width} height={height}>
            <LinearGradient start={vec(0, height)} end={vec(0, 0)} colors={[light.wash, `${light.wash.slice(0, 7)}00`]} />
          </Rect>
          <Rect x={0} y={0} width={width} height={height} color={light.tint} />
          {/* Every shadow in one offscreen layer with one blur, not a blur pass per piece. */}
          <Group layer={<Paint><Blur blur={Math.max(2, 60 * scale)} /></Paint>}>
            {pieces.map((p) => {
              const w = p.widthMm * scale;
              const d = p.depthMm * scale;
              const h = p.heightMm ?? 800;
              const cx = (p.xMm + light.shadowX * h) * scale;
              const cy = (p.yMm + light.shadowY * h) * scale;
              return (
                <Group key={`shadow-${p.key}`} origin={{ x: cx, y: cy }} transform={[{ rotate: (p.rotationDeg * Math.PI) / 180 }]}>
                  <Rect x={cx - w / 2} y={cy - d / 2} width={w} height={d} color={light.shadowColor} />
                </Group>
              );
            })}
          </Group>
        </>
      ) : null}
      {pieces.map((p) => {
        const w = p.widthMm * scale;
        const d = p.depthMm * scale;
        const cx = p.xMm * scale;
        const cy = p.yMm * scale;
        const fill = p.state === 'selected' ? colors.selected : colors.piece;
        const stroke = p.clash ? colors.clash : p.state === 'selected' ? colors.selectedStroke : colors.pieceStroke;
        return (
          <Group key={p.key} origin={{ x: cx, y: cy }} transform={[{ rotate: (p.rotationDeg * Math.PI) / 180 }]}>
            <Rect x={cx - w / 2} y={cy - d / 2} width={w} height={d} color={fill} />
            <Rect x={cx - w / 2} y={cy - d / 2} width={w} height={d} style="stroke" strokeWidth={p.clash || p.state === 'selected' ? 3 : 1.5} color={stroke} />
            {/* The front edge: the side a sofa or chair faces. */}
            <Rect x={cx - w / 2} y={cy + d / 2 - 3} width={w} height={3} color={stroke} />
          </Group>
        );
      })}
      <Rect x={wall / 2} y={wall / 2} width={width - wall} height={height - wall} style="stroke" strokeWidth={wall} color={colors.wall} />
    </Canvas>
  );
}
