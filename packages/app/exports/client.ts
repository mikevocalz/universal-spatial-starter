// Studio+ design exports (W9, `hires-export`): asks Payload for a PNG and
// hands the bytes to the platform's save step (save.web.ts, save.native.ts).
// The server decides the resolution a customer may have; this only names it.
import type { EntitlementsTransport } from '../account/auth-client';

export type ExportResolution = 'standard' | 'high';
export type ExportFailure = 'signed-out' | 'entitlement' | 'not-found' | 'offline' | 'server';
export type ExportResult = { readonly ok: true; readonly bytes: Uint8Array; readonly fileName: string } | { readonly ok: false; readonly failure: ExportFailure };

/** The file name from `Content-Disposition: attachment; filename="…"`, else the fallback. */
function fileNameFrom(header: string | null, fallback: string): string {
  const match = header ? /filename="([^"]+)"/.exec(header) : null;
  return match?.[1] && /^[\w.-]+$/.test(match[1]) ? match[1] : fallback;
}

async function post(transport: EntitlementsTransport, path: string, body: unknown, fallbackName: string): Promise<ExportResult> {
  let response: Response;
  try {
    const headers = { accept: 'image/png', 'content-type': 'application/json', ...((await transport.headers?.()) ?? {}) };
    response = await fetch(`${transport.baseUrl.replace(/\/$/, '')}${path}`, { method: 'POST', credentials: transport.credentials, headers, body: JSON.stringify(body) });
  } catch {
    return { ok: false, failure: 'offline' };
  }
  if (response.ok && response.headers.get('content-type')?.startsWith('image/png')) {
    try {
      return { ok: true, bytes: new Uint8Array(await response.arrayBuffer()), fileName: fileNameFrom(response.headers.get('content-disposition'), fallbackName) };
    } catch {
      // The connection dropped mid-body.
      return { ok: false, failure: 'offline' };
    }
  }
  if (response.status === 401) return { ok: false, failure: 'signed-out' };
  if (response.status === 403) return { ok: false, failure: 'entitlement' };
  if (response.status === 404) return { ok: false, failure: 'not-found' };
  return { ok: false, failure: 'server' };
}

/** A saved room's plan sheet. */
export function exportRoom(transport: EntitlementsTransport, roomId: string, resolution: ExportResolution): Promise<ExportResult> {
  return post(transport, `/payload-api/room-projects/${encodeURIComponent(roomId)}/export`, { resolution }, `room-${resolution}.png`);
}

/** A configured piece's design sheet: the product (Payload id) in one finish. */
export function exportPiece(transport: EntitlementsTransport, productId: string, materialKey: string | null, resolution: ExportResolution): Promise<ExportResult> {
  return post(transport, '/payload-api/exports/piece', { product: productId, materialKey: materialKey ?? undefined, resolution }, `piece-${resolution}.png`);
}
