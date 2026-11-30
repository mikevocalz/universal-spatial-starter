// "Add this room to bag" (Prompt 3, M6): every piece placed in a saved room
// becomes a line on the Medusa cart in one action. The room is read from
// Payload as the signed-in owner (`room-projects`, W7); each placement's
// product and material resolve to a Medusa variant from the Medusa ids the
// sync copied onto the product document. The lines go to Medusa in one
// request (`POST /store/carts/:id/room-lines`), which adds them in one
// add-to-cart workflow: all of them, or none and the reason. Only variant ids
// and quantities are sent; Medusa prices and checks stock (law 3).

/** The most lines one room sends; the room editor caps pieces at 60 (W7 `MAX_PLACEMENTS`). */
export const MAX_ROOM_LINES = 60;
/** The bag's per-line cap (bag-store `MAX_LINE_QUANTITY`), applied to merged lines too. */
export const MAX_ROOM_LINE_QUANTITY = 8;

export interface RoomLine {
  readonly variantId: string;
  readonly quantity: number;
}

/** A placed piece the bag could not take, with the reason in the shopper's words. */
export interface RoomLineProblem {
  readonly title: string;
  readonly reason: string;
}

export interface ResolvedRoom {
  readonly lines: readonly RoomLine[];
  /** Pieces left out before anything was sent: no Medusa product yet, or a material with no variant. */
  readonly skipped: readonly RoomLineProblem[];
}

type Doc = Record<string, unknown>;
const isDoc = (value: unknown): value is Doc => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

/** The Medusa variant on a Payload product document whose option values include the material. */
function variantFor(product: Doc, materialKey: string): string | null {
  for (const variant of Array.isArray(product.variants) ? product.variants.filter(isDoc) : []) {
    const id = text(variant.medusaId);
    if (!id) continue;
    const values = Array.isArray(variant.optionValues) ? variant.optionValues.filter(isDoc) : [];
    if (values.some((v) => text(v.value) === materialKey || text(v.medusaId) === materialKey)) return id;
  }
  return null;
}

/**
 * Turns a Payload room document (read at depth 2, so each placement's product
 * carries its variants and their option values) into cart lines. Two pieces
 * of the same product in the same material become one line of two.
 */
export function resolveRoom(room: unknown): ResolvedRoom {
  const placements = isDoc(room) && Array.isArray(room.placements) ? room.placements.filter(isDoc) : [];
  const quantities = new Map<string, number>();
  const skipped: RoomLineProblem[] = [];
  for (const placement of placements) {
    const product = isDoc(placement.product) ? placement.product : null;
    const title = text(product?.title) || 'A piece';
    const materialKey = text(placement.materialKey);
    const variantId = product && materialKey ? variantFor(product, materialKey) : null;
    if (!variantId) {
      skipped.push({ title, reason: product ? 'This material is not on sale yet.' : 'This piece is no longer in the shop.' });
      continue;
    }
    const next = (quantities.get(variantId) ?? 0) + 1;
    if (next > MAX_ROOM_LINE_QUANTITY) {
      skipped.push({ title, reason: `The bag holds at most ${MAX_ROOM_LINE_QUANTITY} of one piece in one material.` });
      continue;
    }
    quantities.set(variantId, next);
  }
  const lines = [...quantities].map(([variantId, quantity]) => ({ variantId, quantity }));
  return { lines: lines.slice(0, MAX_ROOM_LINES), skipped };
}

/** Reads a saved room as the signed-in person. */
export interface RoomSource {
  read(roomId: string): Promise<unknown>;
}

export interface PayloadRoomSourceOptions {
  /** Payload's origin (the auth origin). */
  readonly baseUrl: string;
  readonly credentials: RequestCredentials;
  readonly headers?: () => Promise<Record<string, string>>;
}

/** Room ids are Payload ids: digits or a UUID-like token. Anything else never reaches the URL. */
const ROOM_ID = /^[A-Za-z0-9-]{1,64}$/;

export class RoomReadError extends Error {
  readonly kind: 'signed-out' | 'not-found' | 'offline' | 'server';
  constructor(kind: RoomReadError['kind'], message: string) {
    super(message);
    this.name = 'RoomReadError';
    this.kind = kind;
  }
}

/** `GET /payload-api/room-projects/:id?depth=2`. Payload's access rules let only the owner (or a shared designer) read it. */
export function payloadRoomSource({ baseUrl, credentials, headers }: PayloadRoomSourceOptions): RoomSource {
  return {
    async read(roomId) {
      if (!ROOM_ID.test(roomId)) throw new RoomReadError('not-found', 'That room does not exist.');
      let response: Response;
      try {
        response = await fetch(`${baseUrl.replace(/\/$/, '')}/payload-api/room-projects/${encodeURIComponent(roomId)}?depth=2`, {
          credentials,
          headers: { accept: 'application/json', ...((await headers?.()) ?? {}) },
        });
      } catch {
        throw new RoomReadError('offline', 'The room could not be loaded. Check your connection and try again.');
      }
      if (response.status === 401 || response.status === 403) throw new RoomReadError('signed-out', 'Sign in to add your room to the bag.');
      if (response.status === 404) throw new RoomReadError('not-found', 'That room does not exist.');
      if (!response.ok) throw new RoomReadError('server', 'The room could not be loaded. Try again in a minute.');
      return response.json();
    },
  };
}
