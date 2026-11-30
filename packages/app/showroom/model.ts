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
