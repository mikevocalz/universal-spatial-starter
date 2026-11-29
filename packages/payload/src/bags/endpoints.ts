// `GET /payload-api/bags/mine` and `POST /payload-api/bags/merge`
// (docs/evidence/W4/CONTRACT.md). Both act for the signed-in user only: the
// owner comes from the session, never from the body.
import type { Endpoint, PayloadRequest } from 'payload';
import { commitTransaction, initTransaction, killTransaction } from 'payload';
import { readUserId } from '../access/roles.ts';
import { lockBag } from './lock.ts';
import { linesFromDoc, mergeLines, parseMergeBody, type BagLine } from './merge.ts';

/** The bag as the endpoints answer it. */
export interface BagView {
  id: number | string;
  items: BagLine[];
}

const PRIVATE = { 'Cache-Control': 'private, no-store' } as const;

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: PRIVATE });
}

/**
 * The user's bag, created empty when they have none. Runs on `req`, so it
 * shares the merge's transaction. Bags are written with
 * `overrideAccess: true` because the owner was taken from the session above.
 */
async function findOrCreateBag(req: PayloadRequest, customer: number | string): Promise<BagView> {
  const found = await req.payload.find({
    collection: 'bags',
    where: { customer: { equals: customer } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  });
  const doc = found.docs[0];
  if (doc !== undefined) return { id: doc.id, items: linesFromDoc(doc.items) };
  const created = await req.payload.create({
    collection: 'bags',
    data: { customer, items: [] },
    depth: 0,
    overrideAccess: true,
    req,
  });
  return { id: created.id, items: [] };
}

/** Largest merge body read; 100 lines of 128-character ids fit in well under this. */
export const MAX_MERGE_BODY_BYTES = 64 * 1024;

type Body = { kind: 'json'; value: unknown } | { kind: 'too-large' } | { kind: 'not-json' };

/** Reads the body as JSON, refusing anything over {@link MAX_MERGE_BODY_BYTES} before parsing. */
async function readJson(req: PayloadRequest): Promise<Body> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > MAX_MERGE_BODY_BYTES) return { kind: 'too-large' };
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
      if (bytes > MAX_MERGE_BODY_BYTES) {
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
 * `GET /bags/mine`: the signed-in user's bag. Reads only: a user with no bag
 * gets `{ id: null, items: [] }`, and the row is created by the first merge.
 */
export const mineEndpoint: Endpoint = {
  path: '/mine',
  method: 'get',
  handler: async (req) => {
    const customer = readUserId(req.user);
    if (customer === undefined) return json({ errors: [{ message: 'Sign in first.' }] }, 401);
    const found = await req.payload.find({
      collection: 'bags',
      where: { customer: { equals: customer } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      req,
    });
    const doc = found.docs[0];
    return json({ bag: doc === undefined ? { id: null, items: [] } : { id: doc.id, items: linesFromDoc(doc.items) } });
  },
};

/** `POST /bags/merge`: adds the guest's lines to the signed-in user's bag in one transaction. */
export const mergeEndpoint: Endpoint = {
  path: '/merge',
  method: 'post',
  handler: async (req) => {
    const customer = readUserId(req.user);
    if (customer === undefined) return json({ errors: [{ message: 'Sign in first.' }] }, 401);
    const body = await readJson(req);
    if (body.kind === 'too-large') return json({ errors: [{ message: `The body may be at most ${MAX_MERGE_BODY_BYTES} bytes.` }] }, 413);
    if (body.kind === 'not-json') return json({ errors: [{ message: 'The body must be JSON.' }] }, 400);
    const parsed = parseMergeBody(body.value);
    if (!parsed.ok) return json({ errors: parsed.errors.map((message) => ({ message })) }, 400);

    const shouldCommit = await initTransaction(req);
    try {
      // Serializes concurrent merges for one user, so two tabs signing in
      // together neither lose lines nor create two bags. The bag's own REST
      // update is admin-only (collections/Bags.ts), so nothing else writes
      // a customer's lines.
      await lockBag(req, customer);
      const bag = await findOrCreateBag(req, customer);
      const { items, applied, dropped } = mergeLines(bag.items, parsed.items);
      if (applied > 0) {
        await req.payload.update({
          collection: 'bags',
          id: bag.id,
          data: { items },
          depth: 0,
          overrideAccess: true,
          req,
        });
      }
      if (shouldCommit) await commitTransaction(req);
      return json({ bag: { id: bag.id, items }, merged: applied, dropped });
    } catch (error) {
      // Only the transaction's owner rolls it back. A failed rollback is
      // logged, never allowed to replace the error that caused it.
      if (shouldCommit) {
        try {
          await killTransaction(req);
        } catch (rollbackError) {
          req.payload.logger.error({ err: rollbackError }, 'bag merge rollback failed');
        }
      }
      throw error;
    }
  },
};
