// The pieces a customer can put on a floor plan: published products with
// declared dimensions, read from Payload's REST API like the product page
// (content/load.ts). Prices are not read here; the bag prices on the server.
import type { Footprint } from './room.ts';

/** One finish a product offers. `premium` is a Studio+ finish (W9): saving it to a room needs Studio+. */
export interface MaterialOption {
  readonly key: string;
  readonly name: string;
  readonly premium: boolean;
}

export interface PlaceableProduct {
  readonly id: string;
  readonly handle: string;
  readonly title: string;
  readonly collection: string;
  readonly footprint: Footprint;
  readonly materials: readonly MaterialOption[];
}

type Doc = Record<string, unknown>;
const isDoc = (value: unknown): value is Doc => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' ? value : '');

/** Materials a populated product offers. Unpopulated ids (depth too low) carry no name, so they are left out. */
export function materialOptions(value: unknown): MaterialOption[] {
  return (Array.isArray(value) ? value : []).filter(isDoc).map((m) => ({ key: text(m.key), name: text(m.name), premium: m.premium === true })).filter((m) => m.key && m.name);
}

export function placeableProduct(doc: unknown): PlaceableProduct | null {
  if (!isDoc(doc) || !isDoc(doc.dimensionsMm)) return null;
  const { width, depth } = doc.dimensionsMm;
  const id = typeof doc.id === 'number' || typeof doc.id === 'string' ? String(doc.id) : '';
  if (!id || !text(doc.handle) || typeof width !== 'number' || typeof depth !== 'number' || width <= 0 || depth <= 0) return null;
  return { id, handle: text(doc.handle), title: text(doc.title), collection: text(doc.collection), footprint: { widthMm: width, depthMm: depth }, materials: materialOptions(doc.materials) };
}

export type PlaceableLoad = { readonly state: 'ready'; readonly products: readonly PlaceableProduct[] } | { readonly state: 'error' };

export async function fetchPlaceable(origin: string, fetcher: typeof fetch = fetch): Promise<PlaceableLoad> {
  const query = 'depth=1&limit=100&sort=title&draft=false&select[title]=true&select[handle]=true&select[collection]=true&select[dimensionsMm]=true&select[materials]=true';
  try {
    const response = await fetcher(`${origin.replace(/\/$/, '')}/payload-api/products?${query}`, { headers: { accept: 'application/json' } });
    if (!response.ok) return { state: 'error' };
    const body = (await response.json()) as { docs?: unknown };
    const products = (Array.isArray(body.docs) ? body.docs : []).map(placeableProduct).filter((p): p is PlaceableProduct => p !== null);
    return { state: 'ready', products };
  } catch {
    return { state: 'error' };
  }
}
