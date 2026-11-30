// `GET /payload-api/wishlists/mine` and `POST /payload-api/wishlists/toggle`.
// Both act for the signed-in user only: the owner comes from the session,
// never from the body.
import type { Endpoint, PayloadRequest } from 'payload';
import { commitTransaction, initTransaction, killTransaction } from 'payload';
import { readUserId } from '../access/roles.ts';
import { lockWishlist } from './lock.ts';
import { MAX_WISHLIST_ITEMS, parseToggleBody, productIdsFromDoc, toggleProductId } from './rules.ts';

const PRIVATE = { 'Cache-Control': 'private, no-store' } as const;

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: PRIVATE });
}

const unauthorized = () => json({ errors: [{ message: 'Sign in first.' }] }, 401);

/** Largest toggle body read; `{ productId, saved }` needs well under 200 bytes. */
export const MAX_TOGGLE_BODY_BYTES = 4 * 1024;

type Body = { kind: 'json'; value: unknown } | { kind: 'too-large' } | { kind: 'not-json' };

/** Reads the body as JSON, refusing anything over {@link MAX_TOGGLE_BODY_BYTES} before parsing. */
async function readJson(req: PayloadRequest): Promise<Body> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > MAX_TOGGLE_BODY_BYTES) return { kind: 'too-large' };
  // Counted in bytes as it streams, so a body with no Content-Length is cut
  // off at the limit instead of buffered whole.
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  const reader = req.body?.getReader();
  if (reader !== undefined) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_TOGGLE_BODY_BYTES) {
        await reader.cancel();
        return { kind: 'too-large' };
      }
      chunks.push(value);
    }
  }
  const text = new TextDecoder().decode(Buffer.concat(chunks));
  try {
    return { kind: 'json', value: JSON.parse(text) as unknown };
  } catch {
    return { kind: 'not-json' };
  }
}

/**
 * The user's wishlist row, or `undefined`. Runs on `req`, so it shares the
 * toggle's transaction. Written with `overrideAccess: true` because the owner
 * was taken from the session, and customers have no REST write.
 */
async function findWishlist(req: PayloadRequest, customer: number | string): Promise<{ id: number | string; productIds: string[] } | undefined> {
  const found = await req.payload.find({
    collection: 'wishlists',
    where: { customer: { equals: customer } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  });
  const doc = found.docs[0];
  return doc === undefined ? undefined : { id: doc.id, productIds: productIdsFromDoc(doc.items) };
}

/** `GET /wishlists/mine`: the signed-in user's saved product ids. Reads only; no row means an empty list. */
export const mineEndpoint: Endpoint = {
  path: '/mine',
  method: 'get',
  handler: async (req) => {
    const customer = readUserId(req.user);
    if (customer === undefined) return unauthorized();
    const wishlist = await findWishlist(req, customer);
    return json({ wishlist: { productIds: wishlist?.productIds ?? [] } });
  },
};

/** `POST /wishlists/toggle`: saves or removes one product, idempotently, in one transaction. */
export const toggleEndpoint: Endpoint = {
  path: '/toggle',
  method: 'post',
  handler: async (req) => {
    const customer = readUserId(req.user);
    if (customer === undefined) return unauthorized();
    const body = await readJson(req);
    if (body.kind === 'too-large') return json({ errors: [{ message: `The body may be at most ${MAX_TOGGLE_BODY_BYTES} bytes.` }] }, 413);
    if (body.kind === 'not-json') return json({ errors: [{ message: 'The body must be JSON.' }] }, 400);
    const parsed = parseToggleBody(body.value);
    if (!parsed.ok) return json({ errors: parsed.errors.map((message) => ({ message })) }, 400);

    const shouldCommit = await initTransaction(req);
    try {
      // Serializes toggles for one user, so two devices saving at once
      // neither drop the other's product nor create two rows. The REST
      // update is admin-only (collections/Wishlists.ts), so nothing else
      // writes a customer's list.
      await lockWishlist(req, customer);
      const wishlist = await findWishlist(req, customer);
      const result = toggleProductId(wishlist?.productIds ?? [], parsed.productId, parsed.saved);
      if (result.kind === 'changed') {
        const data = { items: result.productIds.map((productId) => ({ productId })) };
        if (wishlist === undefined) {
          await req.payload.create({ collection: 'wishlists', data: { customer, ...data }, depth: 0, overrideAccess: true, req });
        } else {
          await req.payload.update({ collection: 'wishlists', id: wishlist.id, data, depth: 0, overrideAccess: true, req });
        }
      }
      if (shouldCommit) await commitTransaction(req);
      if (result.kind === 'full') {
        return json({ errors: [{ message: `A wishlist holds at most ${MAX_WISHLIST_ITEMS} products.` }], wishlist: { productIds: result.productIds } }, 409);
      }
      return json({ wishlist: { productIds: result.productIds } });
    } catch (error) {
      // Only the transaction's owner rolls it back. A failed rollback is
      // logged, never allowed to replace the error that caused it.
      if (shouldCommit) {
        try {
          await killTransaction(req);
        } catch (rollbackError) {
          req.payload.logger.error({ err: rollbackError }, 'wishlist toggle rollback failed');
        }
      }
      throw error;
    }
  },
};
