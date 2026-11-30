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
import { PRIVATE_HEADERS, requireEntitlement, unauthenticated } from '../entitlements/require.ts';
import { loadRaster } from './canvaskit.ts';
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

    const raster = await loadRaster();
    const name = text(room.name) || 'Room';
    const png = renderRoomPlan(
      raster,
      { name, widthMm: num(room.widthMm, 4200), depthMm: num(room.depthMm, 3600), heightMm: num(room.heightMm, 2700), pieces, lightingNote, exportedAt: new Date() },
      resolution,
    );
    return pngResponse(png, exportFileName(name, resolution));
  },
};

/** The most an export reads for one image; a product photo is well under this. */
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const IMAGE_TIMEOUT_MS = 6000;

/**
 * Reads a media file's bytes for the sheet. Only absolute https URLs stored
 * on a media document are fetched (the CDN, docs/adr/0010); redirects are not
 * followed. Anything that fails leaves the image out rather than failing the export.
 */
async function mediaBytes(media: unknown): Promise<Uint8Array | null> {
  const url = isDoc(media) ? text(media.url) : '';
  if (!/^https:\/\//.test(url)) return null;
  try {
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS) });
    if (!response.ok) return null;
    const length = Number(response.headers.get('content-length') ?? '0');
    if (length > MAX_IMAGE_BYTES) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    return bytes.byteLength > MAX_IMAGE_BYTES ? null : bytes;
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
    const productId = typeof b.product === 'number' || (typeof b.product === 'string' && /^\d+$/.test(b.product)) ? b.product : null;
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
  },
};
