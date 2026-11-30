// Studio+ design exports (W9, `hires-export`).
//
//   POST /payload-api/room-projects/:id/export   { resolution?: 'standard' | 'high' }
//   POST /payload-api/exports/piece              { product, materialKey, resolution? }
//
// Both answer a PNG. Anyone who can read the room or the product gets the
// standard export; `high` passes requireEntitlement first, on the server, so
// no client can ask its way past it. Exports are reads: they change nothing
// and never touch the bag, checkout or Stripe.
import type { Endpoint, PayloadRequest, Where } from 'payload';
import { readUserId } from '../access/roles.ts';
import { readBunnyEnv } from '../env.ts';
import { PRIVATE_HEADERS, requireEntitlement, unauthenticated } from '../entitlements/require.ts';
import { loadRaster } from './canvaskit.ts';
import { encodedSize } from './image-size.ts';
import { admit, type Admission } from './limits.ts';
import { renderPieceSheet } from './piece-sheet.ts';
import { exportFileName, pngResponse, readResolution, type ExportResolution } from './resolution.ts';
import { renderRoomPlan, type PlanPiece } from './room-plan.ts';

type Doc = Record<string, unknown>;
const isDoc = (value: unknown): value is Doc => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : '');
const num = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);
const json = (body: unknown, status: number) => Response.json(body, { status, headers: PRIVATE_HEADERS });

/** Hours to the words on the sheet: 17 → "5 pm". */
function hourLabel(hour: number): string {
  const h = ((hour + 11) % 12) + 1;
  return `${h} ${hour < 12 ? 'am' : 'pm'}`;
}

async function gate(req: PayloadRequest, resolution: ExportResolution): Promise<Response | null> {
  if (readUserId(req.user) === undefined) return unauthenticated();
  return resolution === 'high' ? requireEntitlement(req, 'studio_plus') : null;
}

/** A render slot for this user, or the 429 to answer (limits.ts). */
function slot(req: PayloadRequest, resolution: ExportResolution): Admission | Response {
  const admission = admit(String(readUserId(req.user)), resolution);
  if (admission !== null) return admission;
  return Response.json({ error: 'too_many_exports' }, { status: 429, headers: { ...PRIVATE_HEADERS, 'Retry-After': '30' } });
}

export const roomExportEndpoint: Endpoint = {
  path: '/:id/export',
  method: 'post',
  handler: async (req) => {
    const resolution = await readResolution(req);
    if (resolution === null) return json({ error: 'invalid_resolution' }, 400);
    const denied = await gate(req, resolution);
    if (denied !== null) return denied;
    const id = req.routeParams?.id;
    // As the caller: owners, admins, and staff the room is shared with.
    const room = typeof id === 'string' || typeof id === 'number' ? await req.payload.findByID({ collection: 'room-projects' as never, id, depth: 2, user: req.user, overrideAccess: false, disableErrors: true, req }) : null;
    if (!isDoc(room)) return json({ error: 'not_found' }, 404);

    const pieces: PlanPiece[] = [];
    for (const row of Array.isArray(room.placements) ? room.placements.filter(isDoc) : []) {
      const product = isDoc(row.product) ? row.product : null;
      const dims = product && isDoc(product.dimensionsMm) ? product.dimensionsMm : null;
      if (!product || !dims) continue;
      const key = text(row.materialKey);
      const material = (Array.isArray(product.materials) ? product.materials.filter(isDoc) : []).find((m) => text(m.key) === key);
      pieces.push({
        title: text(product.title) || 'A piece',
        material: text(material?.name) || key,
        xMm: num(row.xMm, 0),
        yMm: num(row.yMm, 0),
        rotationDeg: num(row.rotationDeg, 0),
        widthMm: num(dims.width, 1000),
        depthMm: num(dims.depth, 1000),
      });
    }
    const lighting = isDoc(room.lighting) ? room.lighting : null;
    const preset = text(lighting?.preset);
    const hour = lighting?.hour;
    const lightingNote = preset && typeof hour === 'number' ? `${preset[0]!.toUpperCase()}${preset.slice(1)} light, ${hourLabel(hour)}` : null;

    const admission = slot(req, resolution);
    if (admission instanceof Response) return admission;
    try {
      const raster = await loadRaster();
      const name = text(room.name) || 'Room';
      const png = renderRoomPlan(
        raster,
        { name, widthMm: num(room.widthMm, 4200), depthMm: num(room.depthMm, 3600), heightMm: num(room.heightMm, 2700), pieces, lightingNote, exportedAt: new Date() },
        resolution,
      );
      return pngResponse(png, exportFileName(name, resolution));
    } finally {
      admission.release();
    }
  },
};

/** The most an export reads for one image; a product photo is well under this. */
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
/** The largest image the sheet decodes: 36 megapixels, a 6000 × 6000 photograph. */
const MAX_IMAGE_PIXELS = 36_000_000;
const IMAGE_TIMEOUT_MS = 6000;

/** The Bunny CDN's host, the only one media bytes are fetched from (docs/adr/0011). */
function cdnHost(): string | null {
  const cdn = readBunnyEnv(process.env)?.cdnUrl;
  if (!cdn) return null;
  try {
    return new URL(cdn).host;
  } catch {
    return null;
  }
}

/**
 * Reads a media file's bytes for the sheet. Only https URLs on the configured
 * CDN host are fetched; redirects are not followed; the body is read in
 * chunks and dropped past MAX_IMAGE_BYTES; an image over MAX_IMAGE_PIXELS is
 * never decoded. Anything that fails leaves the image out rather than failing
 * the export.
 */
export async function mediaBytes(media: unknown): Promise<Uint8Array | null> {
  const raw = isDoc(media) ? text(media.url) : '';
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  const host = cdnHost();
  if (url.protocol !== 'https:' || host === null || url.host !== host) return null;
  try {
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS) });
    if (!response.ok || !response.body || !response.headers.get('content-type')?.startsWith('image/')) return null;
    if (Number(response.headers.get('content-length') ?? '0') > MAX_IMAGE_BYTES) return null;
    const chunks: Uint8Array[] = [];
    let total = 0;
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_IMAGE_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(total);
    let at = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, at);
      at += chunk.byteLength;
    }
    const size = encodedSize(bytes);
    return size !== null && size.width * size.height <= MAX_IMAGE_PIXELS ? bytes : null;
  } catch {
    return null;
  }
}

export const pieceExportEndpoint: Endpoint = {
  path: '/exports/piece',
  method: 'post',
  handler: async (req) => {
    let body: unknown = {};
    try {
      body = req.json ? await req.json() : {};
    } catch {
      return json({ error: 'invalid_body' }, 400);
    }
    const b = isDoc(body) ? body : {};
    const resolution = b.resolution === undefined ? 'standard' : b.resolution;
    if (resolution !== 'standard' && resolution !== 'high') return json({ error: 'invalid_resolution' }, 400);
    const denied = await gate(req, resolution);
    if (denied !== null) return denied;
    const productId = (typeof b.product === 'number' && Number.isSafeInteger(b.product) && b.product > 0) || (typeof b.product === 'string' && /^\d{1,15}$/.test(b.product)) ? b.product : null;
    const materialKey = typeof b.materialKey === 'string' ? b.materialKey.slice(0, 60) : '';
    if (productId === null) return json({ error: 'invalid_product' }, 400);

    // Published products only, as the shop shows them.
    const found = await req.payload.find({
      collection: 'products' as never,
      where: { and: [{ id: { equals: productId } }, { _status: { equals: 'published' } }] } as Where,
      depth: 2,
      limit: 1,
      overrideAccess: true,
      req,
    });
    const product = found.docs[0] as unknown;
    if (!isDoc(product)) return json({ error: 'not_found' }, 404);
    const materials = Array.isArray(product.materials) ? product.materials.filter(isDoc) : [];
    const material = materialKey ? materials.find((m) => text(m.key) === materialKey) : undefined;
    if (materialKey && !material) return json({ error: 'invalid_material' }, 400);
    const gallery = Array.isArray(product.gallery) ? product.gallery.filter(isDoc) : [];
    const dims = isDoc(product.dimensionsMm) ? product.dimensionsMm : null;

    const admission = slot(req, resolution);
    if (admission instanceof Response) return admission;
    try {
    const [photo, swatch] = await Promise.all([mediaBytes(gallery[0]?.image), mediaBytes(material?.swatch)]);
    const raster = await loadRaster();
    const title = text(product.title) || 'Piece';
    const png = renderPieceSheet(
      raster,
      {
        title,
        collection: text(product.collection),
        material: text(material?.name),
        premium: material?.premium === true,
        photo,
        swatch,
        dimensionsMm: dims && typeof dims.width === 'number' && typeof dims.depth === 'number' && typeof dims.height === 'number' ? { width: dims.width, depth: dims.depth, height: dims.height } : null,
        exportedAt: new Date(),
      },
      resolution,
    );
    return pngResponse(png, exportFileName(material ? `${title} ${text(material.name)}` : title, resolution));
    } finally {
      admission.release();
    }
  },
};
