// Export resolutions. Everyone who can open a room or a piece gets the
// standard export; the high-resolution one is Studio+ (`hires-export` in
// packages/billing plans), checked on the server with requireEntitlement.
import { crc32 } from 'node:zlib';

export const EXPORT_RESOLUTIONS = {
  /** 1600 px on the long side, tagged 150 DPI: a screen or a letter-size print. */
  standard: { longSidePx: 1600, dpi: 150 },
  /** 4800 px on the long side, tagged 300 DPI: an A3 or tabloid print. */
  high: { longSidePx: 4800, dpi: 300 },
} as const;

export type ExportResolution = keyof typeof EXPORT_RESOLUTIONS;

export function isExportResolution(value: unknown): value is ExportResolution {
  return value === 'standard' || value === 'high';
}

/** Reads `{ resolution }` from a JSON body; a missing body means standard. Anything else is null. */
export async function readResolution(req: { json?: () => Promise<unknown> }): Promise<ExportResolution | null> {
  let body: unknown = {};
  try {
    body = req.json ? await req.json() : {};
  } catch {
    body = {};
  }
  const value = typeof body === 'object' && body !== null ? (body as { resolution?: unknown }).resolution : undefined;
  if (value === undefined) return 'standard';
  return isExportResolution(value) ? value : null;
}

/**
 * Adds a pHYs chunk after IHDR so print software reads the intended DPI.
 * CanvasKit's encoder writes none. PNG chunk layout: length, type, data, CRC
 * over type and data (PNG spec, section 5.3); pHYs is pixels per metre.
 */
export function withDpi(png: Uint8Array, dpi: number): Uint8Array {
  const ihdrEnd = 8 + 4 + 4 + 13 + 4;
  const perMetre = Math.round(dpi / 0.0254);
  const chunk = Buffer.alloc(4 + 4 + 9 + 4);
  chunk.writeUInt32BE(9, 0);
  chunk.write('pHYs', 4, 'latin1');
  chunk.writeUInt32BE(perMetre, 8);
  chunk.writeUInt32BE(perMetre, 12);
  chunk.writeUInt8(1, 16);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, 17)), 17);
  return Buffer.concat([png.subarray(0, ihdrEnd), chunk, png.subarray(ihdrEnd)]);
}

/** A file name a download keeps: lowercase words joined by hyphens. */
export function exportFileName(name: string, resolution: ExportResolution): string {
  const base = name.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '') || 'atelier';
  return `${base}-${resolution === 'high' ? 'hires' : 'standard'}.png`;
}

export function pngResponse(png: Uint8Array, fileName: string): Response {
  // Full-resolution catalog photographs can push a lossless PNG above
  // Vercel's buffered response cap. Stream the existing bytes without a
  // Content-Length or a second copy; the PNG, DPI and entitlement are unchanged.
  // https://vercel.com/kb/guide/how-to-bypass-vercel-body-size-limit-serverless-functions
  const chunkBytes = 64 * 1024;
  let offset = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      const end = Math.min(offset + chunkBytes, png.byteLength);
      if (end > offset) controller.enqueue(png.subarray(offset, end));
      offset = end;
      if (offset === png.byteLength) controller.close();
    },
  });
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Content-Disposition': `attachment; filename="${fileName}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
