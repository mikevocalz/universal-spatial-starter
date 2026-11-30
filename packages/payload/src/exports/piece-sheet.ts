// The configured-piece export: a sheet with the product photograph, the
// chosen material's swatch and name, and the piece's measurements. Drawn with
// CanvasKit like the room export.
import type { Font, Image, Paint } from 'canvaskit-wasm';
import { semantic } from '@acme/theme';
import type { Raster } from './canvaskit.ts';
import { feetInches } from './room-plan.ts';
import { EXPORT_RESOLUTIONS, type ExportResolution, withDpi } from './resolution.ts';

export interface PieceInput {
  readonly title: string;
  readonly collection: string;
  readonly material: string;
  readonly premium: boolean;
  /** Encoded image bytes (PNG, JPEG or WebP); null draws a plain well. */
  readonly photo: Uint8Array | null;
  readonly swatch: Uint8Array | null;
  readonly dimensionsMm: { readonly width: number; readonly depth: number; readonly height: number } | null;
  readonly exportedAt: Date;
}

export function renderPieceSheet({ ck, typeface }: Raster, input: PieceInput, resolution: ExportResolution): Uint8Array {
  const { longSidePx, dpi } = EXPORT_RESOLUTIONS[resolution];
  const W = longSidePx;
  const H = Math.round((longSidePx * 2) / 3);
  const u = W / 1600;
  const surface = ck.MakeSurface(W, H);
  if (!surface) throw new Error('export surface could not be created');
  const canvas = surface.getCanvas();
  const paints: Paint[] = [];
  const fonts: Font[] = [];
  const images: Image[] = [];
  const paint = (color: string) => {
    const p = new ck.Paint();
    p.setAntiAlias(true);
    p.setColor(ck.parseColorString(color));
    paints.push(p);
    return p;
  };
  const font = (size: number, bold = false) => {
    const f = new ck.Font(typeface, size * u);
    f.setEmbolden(bold);
    f.setSubpixel(true);
    fonts.push(f);
    return f;
  };
  const decode = (bytes: Uint8Array | null) => {
    if (!bytes) return null;
    const image = ck.MakeImageFromEncoded(bytes);
    if (image) images.push(image);
    return image;
  };
  /** Draws `image` to cover the box, cropped from its centre. */
  const cover = (image: Image, x: number, y: number, w: number, h: number) => {
    const iw = image.width();
    const ih = image.height();
    const s = Math.max(w / iw, h / ih);
    const sw = w / s;
    const sh = h / s;
    const imagePaint = new ck.Paint();
    canvas.drawImageRectOptions(image, ck.XYWHRect((iw - sw) / 2, (ih - sh) / 2, sw, sh), ck.XYWHRect(x, y, w, h), ck.FilterMode.Linear, ck.MipmapMode.Linear, imagePaint);
    imagePaint.delete();
  };

  try {
    canvas.clear(ck.parseColorString(semantic['surface-raised'].light));
    const well = paint(semantic['surface-sunken'].light);
    const ink = paint(semantic.text.light);
    const muted = paint(semantic['text-muted'].light);
    const accent = paint(semantic.accent.light);

    // The photograph fills the left 60% edge to edge.
    const photoW = Math.round(W * 0.6);
    canvas.drawRect(ck.XYWHRect(0, 0, photoW, H), well);
    const photo = decode(input.photo);
    if (photo) cover(photo, 0, 0, photoW, H);

    const x = photoW + 64 * u;
    const textW = W - x - 64 * u;
    const width = (f: Font, s: string) => f.getGlyphWidths(f.getGlyphIDs(s)).reduce((a, b) => a + b, 0);
    const fit = (f: Font, s: string) => {
      if (width(f, s) <= textW) return s;
      let cut = s;
      while (cut.length > 1 && width(f, `${cut}…`) > textW) cut = cut.slice(0, -1);
      return `${cut.trimEnd()}…`;
    };
    let y = 96 * u;
    const mark = font(15, true);
    canvas.drawText('ATELIER', x, y, ink, mark);
    y += 72 * u;
    if (input.collection) {
      canvas.drawText(fit(font(18), input.collection), x, y, muted, font(18));
      y += 44 * u;
    }
    const title = font(40, true);
    canvas.drawText(fit(title, input.title), x, y, ink, title);
    y += 72 * u;

    canvas.drawText('Finish', x, y, muted, font(16, true));
    y += 20 * u;
    const sw = 160 * u;
    canvas.drawRect(ck.XYWHRect(x, y, sw, sw), well);
    const swatch = decode(input.swatch);
    if (swatch) cover(swatch, x, y, sw, sw);
    const name = font(22, true);
    canvas.drawText(fit(name, input.material || 'Standard finish'), x, y + sw + 40 * u, ink, name);
    if (input.premium) canvas.drawText('Studio+ finish', x, y + sw + 70 * u, accent, font(16, true));
    y += sw + 120 * u;

    if (input.dimensionsMm) {
      const d = input.dimensionsMm;
      canvas.drawText('Measurements', x, y, muted, font(16, true));
      canvas.drawText(fit(font(20), `${feetInches(d.width)} W × ${feetInches(d.depth)} D × ${feetInches(d.height)} H`), x, y + 32 * u, ink, font(20));
      canvas.drawText(fit(font(16), `${d.width} × ${d.depth} × ${d.height} mm`), x, y + 60 * u, muted, font(16));
    }

    const footer = [`Exported ${input.exportedAt.toISOString().slice(0, 10)}`, resolution === 'high' ? `${dpi} DPI` : null].filter(Boolean).join(' · ');
    canvas.drawText(footer, x, H - 56 * u, muted, font(15));

    const image = surface.makeImageSnapshot();
    const png = image.encodeToBytes();
    image.delete();
    if (!png) throw new Error('export did not encode');
    return withDpi(png, dpi);
  } finally {
    for (const p of paints) p.delete();
    for (const f of fonts) f.delete();
    for (const i of images) i.delete();
    surface.delete();
  }
}
