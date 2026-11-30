// Quote endpoints (W8), mounted on the quotes collection:
//   POST /quotes/build         an advisor builds a proposal in a thread
//   POST /quotes/:id/accept    the customer turns it into an order
//   POST /quotes/:id/withdraw  the advisor takes it back
// The proposal is a Medusa draft order (medusa-admin.ts); acceptance is M4's
// convert-to-order. Payload records who may accept and posts the card.
import type { Endpoint, PayloadRequest } from 'payload';
import { readRole, readUserId, userHasRole } from '../access/roles.ts';
import { relId, sameId } from './access.ts';
import { loadThread, pushToOtherSide, writeMessage } from './endpoints.ts';
import { ago, fail, inTransaction, json, lockKey, overLimit, readBody, routeId, text } from './http.ts';
import { MAX_QUOTE_LINES, MAX_QUOTE_QUANTITY, MAX_QUOTES_PER_HOUR, MAX_REF_LENGTH, QUOTE_ROLES, QUOTE_VALID_DAYS } from './limits.ts';
import { convertDraftOrder, createDraftOrder, deleteDraftOrder, MedusaAdminError, readMedusaAdminEnv, retrieveDraftOrder, retrieveOrder, type MedusaAdminEnv } from './medusa-admin.ts';
import { messageViews, quoteView } from './views.ts';

type Doc = Record<string, unknown>;

const NOT_CONFIGURED = 'Quotes are not set up on this server yet (MEDUSA_BACKEND_URL and MEDUSA_ADMIN_API_KEY).';
const VARIANT_ID = /^[A-Za-z0-9_]{1,128}$/;
const ROOM_REF = /^[A-Za-z0-9_-]{1,128}$/;

function medusaEnv(): MedusaAdminEnv | undefined {
  return readMedusaAdminEnv(process.env);
}

/**
 * Maps a Medusa failure to an answer. Staff building a quote see Medusa's own
 * reason (a variant out of the channel); customers see a plain message, never
 * Medusa's paths or ids (security review L1). Everything is logged.
 */
function medusaFailure(req: PayloadRequest, error: unknown, action: string, audience: 'staff' | 'customer'): Response {
  if (!(error instanceof MedusaAdminError)) throw error;
  req.payload.logger.warn(`inbox: ${action}: ${error.message}`);
  if (error.status === undefined || error.status >= 500) return fail(502, 'The store did not answer. Try again in a minute.');
  return audience === 'staff' ? fail(422, `Medusa refused the quote: ${error.message}`) : fail(409, 'This quote can no longer be accepted. Ask your advisor to send it again.');
}

/** Parses `items: [{ variantId, quantity }]`, merging repeats. */
function parseItems(value: unknown): { ok: true; items: { variantId: string; quantity: number }[] } | { ok: false; message: string } {
  if (!Array.isArray(value) || value.length === 0) return { ok: false, message: 'Add at least one product to the quote.' };
  if (value.length > MAX_QUOTE_LINES) return { ok: false, message: `A quote holds at most ${MAX_QUOTE_LINES} lines.` };
  const merged = new Map<string, number>();
  for (const raw of value) {
    const item = raw as { variantId?: unknown; quantity?: unknown } | null;
    const variantId = typeof item?.variantId === 'string' && VARIANT_ID.test(item.variantId) ? item.variantId : undefined;
    const quantity = typeof item?.quantity === 'number' && Number.isInteger(item.quantity) ? item.quantity : undefined;
    if (variantId === undefined) return { ok: false, message: 'Every line needs a variant.' };
    if (quantity === undefined || quantity < 1 || quantity > MAX_QUOTE_QUANTITY) return { ok: false, message: `Quantities are whole numbers from 1 to ${MAX_QUOTE_QUANTITY}.` };
    merged.set(variantId, Math.min(MAX_QUOTE_QUANTITY, (merged.get(variantId) ?? 0) + quantity));
  }
  return { ok: true, items: [...merged].map(([variantId, quantity]) => ({ variantId, quantity })) };
}

/**
 * `POST /quotes/build`
 * `{ conversationId, title, note?, items: [{ variantId, quantity }], room?: { ref, title } }`.
 * Only the thread's advisor (or an admin), and only with variants from the
 * Payload catalog, so a quote never names a product the store does not sell.
 */
const buildEndpoint: Endpoint = {
  path: '/build',
  method: 'post',
  handler: async (req) => {
    if (!userHasRole(req.user, QUOTE_ROLES)) return fail(403, 'Only designers, sales reps and admins build quotes.');
    const parsed = await readBody(req);
    if (!parsed.ok) return parsed.response;
    const { value } = parsed;
    const thread = await loadThread(req, typeof value.conversationId === 'string' || typeof value.conversationId === 'number' ? String(value.conversationId) : undefined);
    if (!thread.ok) return thread.response;
    if (thread.side !== 'staff') return fail(403, 'Only the advisor on this conversation builds its quotes.');
    if (thread.doc.status === 'closed') return fail(409, 'This conversation is closed.');
    const title = text(value.title, 160);
    if (title === undefined) return fail(400, 'Give the quote a title of up to 160 characters.');
    const note = value.note === undefined || value.note === '' ? undefined : text(value.note, 2000);
    if (value.note !== undefined && value.note !== '' && note === undefined) return fail(400, 'The note is at most 2000 characters.');
    const items = parseItems(value.items);
    if (!items.ok) return fail(400, items.message);
    let room: { ref: string; title: string } | undefined;
    if (value.room !== undefined && value.room !== null) {
      const raw = value.room as Record<string, unknown>;
      const ref = typeof raw.ref === 'string' && ROOM_REF.test(raw.ref) && raw.ref.length <= MAX_REF_LENGTH ? raw.ref : undefined;
      const roomTitle = text(raw.title, 160);
      if (ref === undefined || roomTitle === undefined) return fail(400, 'A room needs its project id and title.');
      room = { ref, title: roomTitle };
    }

    const known = await req.payload.find({
      collection: 'products',
      where: { 'variants.medusaId': { in: items.items.map((item) => item.variantId) } },
      limit: items.items.length,
      depth: 0,
      overrideAccess: true,
      req,
      select: { variants: true } as never,
    });
    const catalog = new Set(known.docs.flatMap((doc) => ((doc as unknown as { variants?: { medusaId?: string }[] }).variants ?? []).map((variant) => variant.medusaId)));
    const unknown = items.items.find((item) => !catalog.has(item.variantId));
    if (unknown) return fail(400, `Variant ${unknown.variantId} is not in the catalog.`);

    const customer = (await req.payload.findByID({ collection: 'users', id: relId(thread.doc.customer)!, depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null;
    const medusaCustomerId = typeof customer?.medusaCustomerId === 'string' ? customer.medusaCustomerId : undefined;
    if (!customer || medusaCustomerId === undefined) return fail(409, 'This customer has no store account yet. It is created the first time they sign in to the shop.');

    const env = medusaEnv();
    if (env === undefined) return fail(503, NOT_CONFIGURED);
    const limited = await overLimit(req, 'quotes', { and: [{ staff: { equals: readUserId(req.user)! } }, { createdAt: { greater_than: ago(60 * 60_000) } }] }, MAX_QUOTES_PER_HOUR, 'Too many quotes in the last hour.');
    if (limited) return limited;
    let draft;
    try {
      draft = await createDraftOrder(env, { customerId: medusaCustomerId, email: String(customer.email), items: items.items });
    } catch (error) {
      return medusaFailure(req, error, 'create draft order', 'staff');
    }

    const me = readUserId(req.user)!;
    let created: { quote: Doc; message: Doc };
    try {
      created = await inTransaction(req, async () => {
        const quote = (await req.payload.create({
          collection: 'quotes',
          data: {
            title,
            note,
            conversation: thread.doc.id as number,
            customer: customer.id as number,
            staff: (relId(thread.doc.staff) ?? me) as number,
            status: 'sent',
            medusaDraftOrderId: draft.id,
            currencyCode: draft.currency_code,
            total: draft.total,
            lines: draft.items.map((item) => ({ title: item.title, variantId: item.variant_id ?? undefined, quantity: item.quantity, unitPrice: item.unit_price })),
            room,
            expiresAt: new Date(Date.now() + QUOTE_VALID_DAYS * 24 * 60 * 60_000).toISOString(),
          },
          depth: 0,
          overrideAccess: true,
          req,
        })) as unknown as Doc;
        const message = await writeMessage(req, thread.doc, { author: me, authorSide: 'staff', kind: 'quote', quote: quote.id as number, body: note });
        return { quote, message };
      });
    } catch (error) {
      // The draft order would otherwise sit in Medusa with no card pointing at it.
      await deleteDraftOrder(env, draft.id).catch((cleanup: unknown) => req.payload.logger.error({ err: cleanup }, `inbox: orphaned draft order ${draft.id}`));
      throw error;
    }
    pushToOtherSide(req, thread.doc, 'staff');
    const [message] = await messageViews(req, [created.message]);
    return json({ quote: quoteView(created.quote), message }, 201);
  },
};

/** The quote, when `user` may act on it as `side`. Not found and not yours answer alike. */
async function loadQuote(req: PayloadRequest, side: 'customer' | 'staff'): Promise<{ ok: true; doc: Doc } | { ok: false; response: Response }> {
  const me = readUserId(req.user);
  if (me === undefined) return { ok: false, response: fail(401, 'Sign in first.') };
  const id = routeId(req);
  const doc = id === undefined ? null : ((await req.payload.findByID({ collection: 'quotes', id, depth: 0, overrideAccess: true, req }).catch(() => null)) as Doc | null);
  const allowed = doc !== null && (side === 'customer' ? sameId(relId(doc.customer), me) : sameId(relId(doc.staff), me) || readRole(req.user) === 'admin');
  if (!doc || !allowed) return { ok: false, response: fail(404, 'Not found.') };
  return { ok: true, doc };
}

/**
 * `POST /quotes/:id/accept`: the quote's customer accepts it, and Medusa
 * converts the draft into an order (M4's convert-to-order). Locked per quote,
 * so a double tap converts once. Idempotent: when an earlier accept converted
 * the draft but failed before recording it, the next accept finds the order
 * Medusa made and records that instead of failing (security review M2).
 */
const acceptEndpoint: Endpoint = {
  path: '/:id/accept',
  method: 'post',
  handler: async (req) => {
    const loaded = await loadQuote(req, 'customer');
    if (!loaded.ok) return loaded.response;
    const env = medusaEnv();
    if (env === undefined) return fail(503, NOT_CONFIGURED);
    const me = readUserId(req.user)!;
    const user = (await req.payload.findByID({ collection: 'users', id: me, depth: 0, overrideAccess: true, req })) as unknown as Doc;
    const changed = fail(409, 'This quote changed in the store. Ask your advisor for a new one.');

    const outcome = await inTransaction(req, async () => {
      await lockKey(req, `quote:${String(loaded.doc.id)}`);
      const quote = (await req.payload.findByID({ collection: 'quotes', id: loaded.doc.id as number, depth: 0, overrideAccess: true, req })) as unknown as Doc;
      if (quote.status === 'accepted') return { kind: 'done' as const, quote };
      if (quote.status !== 'sent') return { kind: 'refused' as const, response: fail(409, 'This quote was withdrawn.') };
      const draftId = String(quote.medusaDraftOrderId);
      let order: { id: string; display_id: number | null };
      try {
        const draft = await retrieveDraftOrder(env, draftId).catch((error: unknown) => {
          if (error instanceof MedusaAdminError && error.status === 404) return undefined;
          throw error;
        });
        if (draft === undefined || draft.status !== 'draft') {
          // Converted already, by an accept that did not get to record it.
          const existing = await retrieveOrder(env, draftId);
          if (!existing || existing.customer_id !== user.medusaCustomerId) return { kind: 'refused' as const, response: changed };
          order = existing;
        } else {
          // The draft must still be this customer's, priced as sent, and in date.
          if (draft.customer_id !== user.medusaCustomerId) return { kind: 'refused' as const, response: changed };
          if (draft.total !== quote.total) return { kind: 'refused' as const, response: fail(409, 'The price on this quote changed. Ask your advisor to send it again.') };
          if (new Date(String(quote.expiresAt)).getTime() < Date.now()) return { kind: 'refused' as const, response: fail(409, 'This quote has expired. Ask your advisor for a new one.') };
          order = await convertDraftOrder(env, draftId);
        }
      } catch (error) {
        return { kind: 'refused' as const, response: medusaFailure(req, error, `accept quote ${String(quote.id)}`, 'customer') };
      }
      const updated = (await req.payload.update({
        collection: 'quotes',
        id: quote.id as number,
        data: { status: 'accepted', medusaOrderId: order.id, acceptedAt: new Date().toISOString() },
        depth: 0,
        overrideAccess: true,
        req,
      })) as unknown as Doc;
      const thread = (await req.payload.findByID({ collection: 'conversations', id: relId(quote.conversation)!, depth: 0, overrideAccess: true, req })) as unknown as Doc;
      await writeMessage(req, thread, { kind: 'system', body: `Quote accepted: ${String(quote.title)}. Order ${order.display_id ?? order.id} is placed.` });
      return { kind: 'accepted' as const, quote: updated, thread };
    });
    if (outcome.kind === 'refused') return outcome.response;
    if (outcome.kind === 'accepted') pushToOtherSide(req, outcome.thread, 'customer');
    return json({ quote: quoteView(outcome.quote) });
  },
};

/** `POST /quotes/:id/withdraw`: the advisor takes back a quote the customer has not accepted. */
const withdrawEndpoint: Endpoint = {
  path: '/:id/withdraw',
  method: 'post',
  handler: async (req) => {
    if (!userHasRole(req.user, QUOTE_ROLES)) return fail(403, 'Only designers, sales reps and admins withdraw quotes.');
    const loaded = await loadQuote(req, 'staff');
    if (!loaded.ok) return loaded.response;
    const outcome = await inTransaction(req, async () => {
      await lockKey(req, `quote:${String(loaded.doc.id)}`);
      const quote = (await req.payload.findByID({ collection: 'quotes', id: loaded.doc.id as number, depth: 0, overrideAccess: true, req })) as unknown as Doc;
      if (quote.status === 'accepted') return { ok: false as const, response: fail(409, 'An accepted quote is an order; cancel the order in Medusa instead.') };
      if (quote.status === 'withdrawn') return { ok: true as const, quote };
      const updated = (await req.payload.update({ collection: 'quotes', id: quote.id as number, data: { status: 'withdrawn' }, depth: 0, overrideAccess: true, req })) as unknown as Doc;
      const thread = (await req.payload.findByID({ collection: 'conversations', id: relId(quote.conversation)!, depth: 0, overrideAccess: true, req })) as unknown as Doc;
      await writeMessage(req, thread, { kind: 'system', body: `Quote withdrawn: ${String(quote.title)}.` });
      return { ok: true as const, quote: updated };
    });
    if (!outcome.ok) return outcome.response;
    const env = medusaEnv();
    if (env !== undefined) {
      await deleteDraftOrder(env, String(outcome.quote.medusaDraftOrderId)).catch((error: unknown) =>
        req.payload.logger.warn({ err: error }, `inbox: draft order ${String(outcome.quote.medusaDraftOrderId)} was not removed`),
      );
    }
    return json({ quote: quoteView(outcome.quote) });
  },
};

export const quoteEndpoints: Endpoint[] = [buildEndpoint, acceptEndpoint, withdrawEndpoint];
