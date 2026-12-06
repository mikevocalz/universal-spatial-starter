'use client';

import { View } from '../html/elements.web';
import type { FloorPlanCanvasProps } from './types';

/** The browser can draw the measured plan immediately, including on devices without WebGL. */
export function FloorPlanCanvas({ roomWidthMm, roomDepthMm, width, gridMm = 500, pieces, colors, light }: FloorPlanCanvasProps) {
  const scale = width / roomWidthMm;
  const cell = gridMm * scale;
  const wall = Math.max(2, Math.round(scale * 75));
  const grid = [`linear-gradient(90deg, var(--color-border, ${colors.grid}) 1px, transparent 1px)`, `linear-gradient(var(--color-border, ${colors.grid}) 1px, transparent 1px)`];
  return (
    <View aria-hidden style={{
      position: 'relative', overflow: 'hidden', pointerEvents: 'none', width, height: roomDepthMm * scale,
      backgroundColor: 'var(--color-surface-raised, ' + colors.floor + ')', backgroundImage: grid.join(', '), backgroundSize: `${cell}px ${cell}px`,
    }}>
      {light && <View style={{ position: 'absolute', inset: 0, backgroundColor: light.tint, backgroundImage: `linear-gradient(to top, ${light.wash}, transparent)` }} />}
      {pieces.map((piece) => {
        const w = piece.widthMm * scale;
        const d = piece.depthMm * scale;
        const selected = piece.state === 'selected';
        const stroke = piece.clash ? `var(--color-danger, ${colors.clash})` : selected ? `var(--color-accent, ${colors.selectedStroke})` : `var(--color-border-strong, ${colors.pieceStroke})`;
        const angle = piece.rotationDeg * Math.PI / 180;
        const shadow = (piece.heightMm ?? 800) * scale;
        return <View key={piece.key} style={{
          position: 'absolute', width: w, height: d, left: piece.xMm * scale - w / 2, top: piece.yMm * scale - d / 2,
          transform: `rotate(${piece.rotationDeg}deg)`, boxSizing: 'border-box',
          backgroundColor: selected ? 'color-mix(in srgb, var(--color-accent) 24%, var(--color-surface))' : `var(--color-surface-sunken, ${colors.piece})`, borderWidth: selected || piece.clash ? 3 : 1.5, borderStyle: 'solid', borderColor: stroke,
          borderBottomWidth: 4, boxShadow: light ? `${(Math.cos(angle) * light.shadowX + Math.sin(angle) * light.shadowY) * shadow}px ${(Math.cos(angle) * light.shadowY - Math.sin(angle) * light.shadowX) * shadow}px ${Math.max(2, 60 * scale)}px ${light.shadowColor}` : undefined,
        }} />;
      })}
      <View style={{ position: 'absolute', inset: 0, border: `${wall}px solid var(--color-border-strong, ${colors.wall})`, boxSizing: 'border-box' }} />
    </View>
  );
}
