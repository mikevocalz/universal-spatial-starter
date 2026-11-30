// CanvasKit (Skia compiled to WebAssembly) on the server, for Studio+ design
// exports. A CPU raster surface draws the floor plan and the piece sheet and
// encodes PNG; nothing here needs a GPU or the system's fonts.
//
// canvaskit-wasm runs as an external package (apps/web next.config.ts,
// serverExternalPackages), so its loader finds canvaskit.wasm beside its own
// canvaskit.js. The typeface is Archivo, the app's text face, read from
// packages/assets/fonts (OFL-archivo.txt) and traced into the server bundle by
// outputFileTracingIncludes.
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import CanvasKitInit, { type CanvasKit, type Typeface } from 'canvaskit-wasm';

export interface Raster {
  readonly ck: CanvasKit;
  readonly typeface: Typeface;
}

const FONT_FILE = 'Archivo-Variable.ttf';

/** Where the font lives: beside @acme/assets when it resolves, else up the tree from the working directory. */
function fontPath(): string {
  const candidates: string[] = [];
  try {
    const load = createRequire(path.join(process.cwd(), 'package.json'));
    candidates.push(path.join(path.dirname(load.resolve('@acme/assets/package.json')), 'fonts', FONT_FILE));
  } catch {
    // Not resolvable from here; the walk below covers the monorepo layout.
  }
  for (let dir = process.cwd(), i = 0; i < 5; i++, dir = path.dirname(dir)) candidates.push(path.join(dir, 'packages', 'assets', 'fonts', FONT_FILE));
  const found = candidates.find((file) => existsSync(file));
  if (!found) throw new Error(`export font ${FONT_FILE} not found`);
  return found;
}

let loading: Promise<Raster> | null = null;

/** Loads CanvasKit and the typeface once per server process. */
export function loadRaster(): Promise<Raster> {
  loading ??= (async () => {
    const ck = await CanvasKitInit();
    const bytes = readFileSync(fontPath());
    const typeface = ck.Typeface.MakeTypefaceFromData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    if (!typeface) throw new Error('export font did not load');
    return { ck, typeface };
  })().catch((error: unknown) => {
    // A failed load is retried on the next export, not cached.
    loading = null;
    throw error;
  });
  return loading;
}
