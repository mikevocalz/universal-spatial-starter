// The room export: a printable sheet with the room's floor plan drawn to
// scale, every piece numbered on the plan and listed with its material, a
// scale bar and the room's measurements. Drawn with CanvasKit (canvaskit.ts)
// in the light scheme's colours, so a print reads as the app does.
import type { Canvas, Font, Paint } from 'canvaskit-wasm';
import { atelier, semantic } from '@acme/theme';
import type { Raster } from './canvaskit.ts';
import { EXPORT_RESOLUTIONS, type ExportResolution, withDpi } from './resolution.ts';

export interface PlanPiece {
  readonly title: string;
  readonly material: string;
  readonly xMm: number;
  readonly yMm: number;
  readonly rotationDeg: number;
  readonly widthMm: number;
  readonly depthMm: number;
}

export interface PlanInput {
  readonly name: string;
  readonly widthMm: number;
  readonly depthMm: number;
  readonly heightMm: number;
  readonly pieces: readonly PlanPiece[];
  /** e.g. "Warm light, 5 pm", when the room has a lighting setting. */
  readonly lightingNote: string | null;
  readonly exportedAt: Date;
}

const C = {
  paper: semantic['surface-raised'].light,
  floor: atelier.linen,
  grid: semantic.border.light,
  wall: semantic.text.light,
  ink: semantic.text.light,
  muted: semantic['text-muted'].light,
  piece: semantic['surface-sunken'].light,
  pieceStroke: semantic['border-strong'].light,
  accent: semantic.accent.light,
} as const;

const MM_PER_INCH = 25.4;
export function feetInches(mm: number): string {
  const total = Math.round(mm / MM_PER_INCH);
  const feet = Math.floor(total / 12);
  const inches = total % 12;
  return inches === 0 ? `${feet}′` : `${feet}′ ${inches}″`;
}

/** Text clipped to `maxWidth` with an ellipsis, measured with the font. */
function fit(font: Font, text: string, maxWidth: number): string {
  const width = (s: string) => font.getGlyphWidths(font.getGlyphIDs(s)).reduce((a, b) => a + b, 0);
  if (width(text) <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && width(`${cut}…`) > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

function textWidth(font: Font, text: string): number {
  return font.getGlyphWidths(font.getGlyphIDs(text)).reduce((a, b) => a + b, 0);
}

export function renderRoomPlan({ ck, typeface }: Raster, input: PlanInput, resolution: ExportResolution): Uint8Array {
  const { longSidePx, dpi } = EXPORT_RESOLUTIONS[resolution];
  // A landscape sheet, 3:2; `u` is one unit at the 1600 px standard size.
  const W = longSidePx;
  const H = Math.round((longSidePx * 2) / 3);
  const u = W / 1600;
  const surface = ck.MakeSurface(W, H);
  if (!surface) throw new Error('export surface could not be created');
  const canvas: Canvas = surface.getCanvas();
  const paints: Paint[] = [];
  const paint = (color: string, style: 'fill' | 'stroke' = 'fill', strokeWidth = 1) => {
    const p = new ck.Paint();
    p.setAntiAlias(true);
    p.setColor(ck.parseColorString(color));
    p.setStyle(style === 'fill' ? ck.PaintStyle.Fill : ck.PaintStyle.Stroke);
    p.setStrokeWidth(strokeWidth);
    paints.push(p);
    return p;
  };
  const fonts: Font[] = [];
  const font = (size: number, weight: 'regular' | 'bold' = 'regular') => {
    const f = new ck.Font(typeface, size * u);
    f.setEmbolden(weight === 'bold');
    f.setSubpixel(true);
    fonts.push(f);
    return f;
  };

  try {
    canvas.clear(ck.parseColorString(C.paper));
    const margin = 64 * u;
    const title = font(40, 'bold');
    const body = font(20);
    const small = font(16);
    const label = font(15, 'bold');
    const ink = paint(C.ink);
    const muted = paint(C.muted);

    // Header: the room, its size, and where it came from.
    canvas.drawText(fit(title, input.name || 'Room', W - 2 * margin - 220 * u), margin, margin + 36 * u, ink, title);
    const sizeLine = `${feetInches(input.widthMm)} wide × ${feetInches(input.depthMm)} deep, ${feetInches(input.heightMm)} ceiling · ${input.pieces.length === 1 ? '1 piece' : `${input.pieces.length} pieces`}`;
    canvas.drawText(sizeLine, margin, margin + 72 * u, muted, body);
    const mark = 'ATELIER';
    canvas.drawText(mark, W - margin - textWidth(label, mark), margin + 30 * u, ink, label);

    // Plan box on the left, legend on the right.
    const legendW = 440 * u;
    const top = margin + 112 * u;
    const bottom = H - margin - 56 * u;
    const boxW = W - 2 * margin - legendW - 48 * u;
    const boxH = bottom - top;
    const scale = Math.min(boxW / input.widthMm, boxH / input.depthMm);
    const planW = input.widthMm * scale;
    const planH = input.depthMm * scale;
    const ox = margin + (boxW - planW) / 2;
    const oy = top + (boxH - planH) / 2;

    canvas.drawRect(ck.XYWHRect(ox, oy, planW, planH), paint(C.floor));
    const grid = paint(C.grid, 'stroke', Math.max(1, u));
    for (let x = 500; x < input.widthMm; x += 500) canvas.drawLine(ox + x * scale, oy, ox + x * scale, oy + planH, grid);
    for (let y = 500; y < input.depthMm; y += 500) canvas.drawLine(ox, oy + y * scale, ox + planW, oy + y * scale, grid);

    const fill = paint(C.piece);
    const stroke = paint(C.pieceStroke, 'stroke', 1.5 * u);
    const front = paint(C.pieceStroke);
    const badge = paint(C.accent);
    const onBadge = paint(atelier.linen);
    const numberFont = font(14, 'bold');
    input.pieces.forEach((p, i) => {
      const cx = ox + p.xMm * scale;
      const cy = oy + p.yMm * scale;
      const w = p.widthMm * scale;
      const d = p.depthMm * scale;
      canvas.save();
      canvas.rotate(p.rotationDeg, cx, cy);
      canvas.drawRect(ck.XYWHRect(cx - w / 2, cy - d / 2, w, d), fill);
      canvas.drawRect(ck.XYWHRect(cx - w / 2, cy - d / 2, w, d), stroke);
      // The front edge: the side a sofa or chair faces.
      canvas.drawRect(ck.XYWHRect(cx - w / 2, cy + d / 2 - 3 * u, w, 3 * u), front);
      canvas.restore();
      const n = String(i + 1);
      const r = 13 * u;
      canvas.drawCircle(cx, cy, r, badge);
      canvas.drawText(n, cx - textWidth(numberFont, n) / 2, cy + 5 * u, onBadge, numberFont);
    });
    const wall = Math.max(2 * u, 120 * scale);
    canvas.drawRect(ck.XYWHRect(ox + wall / 2, oy + wall / 2, planW - wall, planH - wall), paint(C.wall, 'stroke', wall));

    // Scale bar: one metre and its length in feet and inches, under the plan.
    const barY = oy + planH + 32 * u;
    const metre = 1000 * scale;
    const bar = paint(C.ink, 'stroke', 2 * u);
    canvas.drawLine(ox, barY, ox + metre, barY, bar);
    canvas.drawLine(ox, barY - 6 * u, ox, barY + 6 * u, bar);
    canvas.drawLine(ox + metre, barY - 6 * u, ox + metre, barY + 6 * u, bar);
    canvas.drawText(`1 m (${feetInches(1000)})`, ox + metre + 12 * u, barY + 6 * u, muted, small);

    // Legend: number, piece, material.
    const lx = W - margin - legendW;
    let ly = top + 8 * u;
    canvas.drawText('Pieces', lx, ly + 18 * u, ink, label);
    ly += 44 * u;
    const rowH = 52 * u;
    const maxRows = Math.max(1, Math.floor((bottom - ly - 40 * u) / rowH));
    const shown = input.pieces.slice(0, maxRows);
    shown.forEach((p, i) => {
      const n = String(i + 1);
      canvas.drawCircle(lx + 13 * u, ly + 6 * u, 13 * u, badge);
      canvas.drawText(n, lx + 13 * u - textWidth(numberFont, n) / 2, ly + 11 * u, onBadge, numberFont);
      canvas.drawText(fit(body, p.title, legendW - 44 * u), lx + 40 * u, ly + 12 * u, ink, body);
      canvas.drawText(fit(small, `${p.material || 'No material chosen'} · ${feetInches(p.widthMm)} × ${feetInches(p.depthMm)}`, legendW - 44 * u), lx + 40 * u, ly + 36 * u, muted, small);
      ly += rowH;
    });
    if (input.pieces.length > shown.length) canvas.drawText(`and ${input.pieces.length - shown.length} more`, lx + 40 * u, ly + 12 * u, muted, small);
    if (input.pieces.length === 0) canvas.drawText('No pieces placed yet.', lx, ly + 12 * u, muted, small);

    // Footer.
    const footer = [input.lightingNote, `Exported ${input.exportedAt.toISOString().slice(0, 10)}`, resolution === 'high' ? `${dpi} DPI` : null].filter(Boolean).join(' · ');
    canvas.drawText(footer, margin, H - margin + 8 * u, muted, small);

    const image = surface.makeImageSnapshot();
    const png = image.encodeToBytes();
    image.delete();
    if (!png) throw new Error('export did not encode');
    return withDpi(png, dpi);
  } finally {
    for (const p of paints) p.delete();
    for (const f of fonts) f.delete();
    surface.delete();
  }
}
