// The Showroom's reading of Payload's `showroom-rooms` collection: curated
// rooms, the pieces set in each, and the tour through it. Imports no React,
// so Node, Metro and Next all load it.
import type { Load } from '../content/load.ts';
import { approvedModel, imageRef, type ApprovedModel, type ImageRef } from '../content/model.ts';

export interface ShowroomPiece {
  readonly handle: string;
  readonly title: string;
  readonly collection: string;
  readonly image: ImageRef | null;
  readonly model: ApprovedModel | null;
  /** Declared width in metres, for spacing pieces in the immersive room; 1 when the product has none. */
  readonly widthM: number;
}

export interface ShowroomStop {
  readonly key: string;
  readonly heading: string;
  readonly body: string;
  readonly image: ImageRef;
}

export interface ShowroomRoom {
  readonly slug: string;
  readonly title: string;
  readonly summary: string;
  readonly hero: ImageRef | null;
  readonly pieces: readonly ShowroomPiece[];
  readonly tour: readonly ShowroomStop[];
  /** A Studio+ immersive presentation (W9 `xr-presentations`): the page is public, stepping in needs Studio+. */
  readonly premium: boolean;
}

type Doc = Record<string, unknown>;
const isDoc = (value: unknown): value is Doc => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : '');

function piece(value: unknown): ShowroomPiece | null {
  if (!isDoc(value) || !text(value.handle)) return null;
  const first = Array.isArray(value.gallery) ? value.gallery.find(isDoc) : undefined;
  const width = isDoc(value.dimensionsMm) && typeof value.dimensionsMm.width === 'number' ? value.dimensionsMm.width : 1000;
  return { handle: text(value.handle), title: text(value.title), collection: text(value.collection), image: imageRef(first?.image), model: approvedModel(value.spatialModel), widthM: width / 1000 };
}

/** A published room at depth 2: pieces with their photographs and models populated. */
export function showroomRoom(doc: unknown): ShowroomRoom | null {
  if (!isDoc(doc) || !text(doc.slug) || !text(doc.title)) return null;
  const tour: ShowroomStop[] = [];
  for (const [index, row] of (Array.isArray(doc.tour) ? doc.tour : []).entries()) {
    if (!isDoc(row)) continue;
    const image = imageRef(row.image);
    if (image && text(row.heading)) tour.push({ key: text(row.id) || `stop-${index}`, heading: text(row.heading), body: text(row.body), image });
  }
  return {
    slug: text(doc.slug),
    title: text(doc.title),
    summary: text(doc.summary),
    hero: imageRef(doc.hero),
    pieces: (Array.isArray(doc.pieces) ? doc.pieces : []).map(piece).filter((p): p is ShowroomPiece => p !== null),
    tour,
    premium: doc.premium === true,
  };
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

async function read(origin: string, query: string, fetcher: Fetch): Promise<Load<unknown[]>> {
  try {
    const response = await fetcher(`${origin.replace(/\/$/, '')}/payload-api/showroom-rooms?${query}&draft=false`, { headers: { accept: 'application/json' } });
    if (!response.ok) return { state: 'error' };
    const body = (await response.json()) as { docs?: unknown };
    return { state: 'ready', value: Array.isArray(body.docs) ? body.docs : [] };
  } catch {
    return { state: 'error' };
  }
}

/** Every published room, in the merchandiser's order. An empty list is ready, not missing: the tab has its own empty state. */
export async function fetchShowroom(origin: string, fetcher: Fetch = fetch): Promise<Load<ShowroomRoom[]>> {
  const result = await read(origin, 'depth=1&limit=24&sort=order', fetcher);
  if (result.state !== 'ready') return result;
  return { state: 'ready', value: result.value.map(showroomRoom).filter((r): r is ShowroomRoom => r !== null) };
}

export async function fetchShowroomRoom(origin: string, slug: string, fetcher: Fetch = fetch): Promise<Load<ShowroomRoom>> {
  const result = await read(origin, `where[slug][equals]=${encodeURIComponent(slug)}&depth=2&limit=1`, fetcher);
  if (result.state !== 'ready') return result;
  const room = showroomRoom(result.value[0]);
  return room ? { state: 'ready', value: room } : { state: 'missing' };
}

/** One piece as the immersive presentation places it (`GET /payload-api/showroom-rooms/presentation/:slug`). */
export interface PresentedPiece {
  readonly key: string;
  readonly model: { readonly url: string; readonly scale: number; readonly position: readonly [number, number, number]; readonly rotation: readonly [number, number, number] };
  readonly widthM: number;
}

export type PresentationFailure = 'signed-out' | 'entitlement' | 'not-found' | 'offline' | 'server';
export type PresentationResult = { readonly ok: true; readonly pieces: readonly PresentedPiece[] } | { readonly ok: false; readonly failure: PresentationFailure };

const triple = (value: unknown): [number, number, number] | null =>
  Array.isArray(value) && value.length === 3 && value.every((n) => typeof n === 'number' && Number.isFinite(n)) ? [value[0], value[1], value[2]] : null;

function presentedPiece(value: unknown): PresentedPiece | null {
  if (!isDoc(value) || !text(value.key) || !isDoc(value.model)) return null;
  const { url, scale } = value.model;
  const position = triple(value.model.position);
  const rotation = triple(value.model.rotation);
  if (typeof url !== 'string' || !/^https:\/\//.test(url) || typeof scale !== 'number' || !position || !rotation) return null;
  return { key: text(value.key), model: { url, scale, position, rotation }, widthM: typeof value.widthM === 'number' && value.widthM > 0 ? value.widthM : 1 };
}

/**
 * The pieces to place in the immersive room. A Studio+ presentation answers
 * only to a member; the server decides (requireEntitlement), so the request
 * carries the session: the cookie on web, the bearer header on native.
 */
export async function fetchPresentation(transport: { readonly baseUrl: string; readonly credentials: RequestCredentials; readonly headers?: () => Promise<Record<string, string>> }, slug: string): Promise<PresentationResult> {
  let response: Response;
  try {
    const headers = { accept: 'application/json', ...((await transport.headers?.()) ?? {}) };
    response = await fetch(`${transport.baseUrl.replace(/\/$/, '')}/payload-api/showroom-rooms/presentation/${encodeURIComponent(slug)}`, { credentials: transport.credentials, headers });
  } catch {
    return { ok: false, failure: 'offline' };
  }
  if (response.status === 401) return { ok: false, failure: 'signed-out' };
  if (response.status === 403) return { ok: false, failure: 'entitlement' };
  if (response.status === 404) return { ok: false, failure: 'not-found' };
  if (!response.ok) return { ok: false, failure: 'server' };
  const body = (await response.json().catch(() => null)) as { pieces?: unknown } | null;
  const pieces = (Array.isArray(body?.pieces) ? body.pieces : []).map(presentedPiece).filter((p): p is PresentedPiece => p !== null);
  // A room with no model left to place has nothing to step into.
  return pieces.length > 0 ? { ok: true, pieces } : { ok: false, failure: 'not-found' };
}
