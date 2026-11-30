// What the Inbox endpoints send to clients (W8). Built from Payload documents
// here, so no endpoint returns a raw row with fields the other side should not
// see (an email, a Fishjam room id, a draft order id).
import type { PayloadRequest } from 'payload';
import { readRole } from '../access/roles.ts';
import { relId, sameId } from './access.ts';

/** One side of a thread as the other side sees it: a display name and nothing more. */
export interface PersonView {
  id: string;
  name: string;
  side: 'customer' | 'staff';
}

export interface QuoteLineView {
  title: string;
  /** The Medusa variant, for adding the line to the bag. */
  variantId: string | null;
  quantity: number;
  unitPrice: number;
}

export interface QuoteView {
  id: string;
  title: string;
  note: string | null;
  status: 'sent' | 'accepted' | 'withdrawn';
  currencyCode: string;
  total: number;
  lines: QuoteLineView[];
  room: RoomView | null;
  expiresAt: string | null;
}

/** A W7 room project as a card shows it. */
export interface RoomView {
  id: string;
  title: string;
}

export interface MessageView {
  id: string;
  kind: 'text' | 'product' | 'room' | 'quote' | 'system';
  body: string | null;
  createdAt: string;
  author: PersonView | null;
  product: { id: string; title: string; slug: string | null } | null;
  room: RoomView | null;
  quote: QuoteView | null;
}

export interface ConversationView {
  id: string;
  subject: string;
  topic: 'sales' | 'design';
  status: 'open' | 'closed';
  customer: PersonView;
  staff: PersonView | null;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
  unread: boolean;
  /** Which side the reader is on. */
  you: 'customer' | 'staff';
}

type Doc = Record<string, unknown>;

const str = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/** A user's display name, or a generic label when they set none. Never any part of the email. */
function displayName(user: Doc | undefined, fallback: string): string {
  const name = str(user?.name)?.trim();
  return name ? name : fallback;
}

/** Loads the users a set of documents point at, in one query. */
export async function loadPeople(req: PayloadRequest, ids: Iterable<unknown>): Promise<Map<string, Doc>> {
  const wanted = [...new Set([...ids].map(relId).filter((id): id is number | string => id !== undefined).map(String))];
  if (wanted.length === 0) return new Map();
  const found = await req.payload.find({
    collection: 'users',
    where: { id: { in: wanted } },
    limit: wanted.length,
    depth: 0,
    overrideAccess: true,
    req,
  });
  return new Map((found.docs as unknown as Doc[]).map((doc) => [String(doc.id), doc]));
}

export function personView(people: Map<string, Doc>, value: unknown): PersonView | null {
  const id = relId(value);
  if (id === undefined) return null;
  const user = people.get(String(id));
  const side = readRole(user) === 'customer' || user === undefined ? 'customer' : 'staff';
  return { id: String(id), name: displayName(user, side === 'staff' ? 'ATELIER advisor' : 'Customer'), side };
}

/** Room project names by id, in one query. */
async function loadRooms(req: PayloadRequest, ids: Iterable<unknown>): Promise<Map<string, RoomView>> {
  const wanted = [...new Set([...ids].map(relId).filter((id): id is number | string => id !== undefined).map(String))];
  if (wanted.length === 0) return new Map();
  const found = await req.payload.find({ collection: 'room-projects', where: { id: { in: wanted } }, limit: wanted.length, depth: 0, overrideAccess: true, req });
  return new Map((found.docs as unknown as Doc[]).map((doc) => [String(doc.id), { id: String(doc.id), title: str(doc.name) ?? 'Room project' }]));
}

function quoteView(doc: Doc, rooms: Map<string, RoomView>): QuoteView {
  const lines = Array.isArray(doc.lines) ? (doc.lines as Doc[]) : [];
  const roomId = relId(doc.roomProject);
  return {
    id: String(doc.id),
    title: str(doc.title) ?? 'Quote',
    note: str(doc.note),
    status: (str(doc.status) ?? 'sent') as QuoteView['status'],
    currencyCode: (str(doc.currencyCode) ?? 'usd').toLowerCase(),
    total: typeof doc.total === 'number' ? doc.total : 0,
    lines: lines.map((line) => ({
      title: str(line.title) ?? '',
      variantId: str(line.variantId),
      quantity: typeof line.quantity === 'number' ? line.quantity : 1,
      unitPrice: typeof line.unitPrice === 'number' ? line.unitPrice : 0,
    })),
    room: roomId === undefined ? null : (rooms.get(String(roomId)) ?? null),
    expiresAt: str(doc.expiresAt),
  };
}

/** Quotes as clients see them, with their room projects' names. */
export async function quoteViews(req: PayloadRequest, docs: Doc[]): Promise<QuoteView[]> {
  const rooms = await loadRooms(
    req,
    docs.map((doc) => doc.roomProject),
  );
  return docs.map((doc) => quoteView(doc, rooms));
}

/**
 * Messages as clients see them. Products and quotes are loaded in two
 * queries for the whole page, never one per message.
 */
export async function messageViews(req: PayloadRequest, docs: Doc[]): Promise<MessageView[]> {
  const productIds = docs.map((doc) => relId(doc.product)).filter((id) => id !== undefined);
  const quoteIds = docs.map((doc) => relId(doc.quote)).filter((id) => id !== undefined);
  const [people, products, quotes] = await Promise.all([
    loadPeople(req, docs.map((doc) => doc.author)),
    productIds.length === 0
      ? Promise.resolve([] as Doc[])
      : req.payload
          .find({ collection: 'products', where: { id: { in: productIds } }, limit: productIds.length, depth: 0, overrideAccess: true, req, select: { title: true, slug: true } as never })
          .then((result) => result.docs as unknown as Doc[]),
    quoteIds.length === 0
      ? Promise.resolve([] as Doc[])
      : req.payload
          .find({ collection: 'quotes', where: { id: { in: quoteIds } }, limit: quoteIds.length, depth: 0, overrideAccess: true, req })
          .then((result) => result.docs as unknown as Doc[]),
  ]);
  const productById = new Map(products.map((doc) => [String(doc.id), doc]));
  const quoteById = new Map(quotes.map((doc) => [String(doc.id), doc]));
  const rooms = await loadRooms(req, [...docs.map((doc) => doc.roomProject), ...quotes.map((doc) => doc.roomProject)]);
  return docs.map((doc) => {
    const product = productById.get(String(relId(doc.product)));
    const quote = quoteById.get(String(relId(doc.quote)));
    const roomId = relId(doc.roomProject);
    return {
      id: String(doc.id),
      kind: (str(doc.kind) ?? 'text') as MessageView['kind'],
      body: str(doc.body),
      createdAt: str(doc.createdAt) ?? new Date(0).toISOString(),
      author: personView(people, doc.author),
      product: product ? { id: String(product.id), title: str(product.title) ?? 'Product', slug: str(product.slug) } : null,
      room: roomId === undefined ? null : (rooms.get(String(roomId)) ?? null),
      quote: quote ? quoteView(quote, rooms) : null,
    };
  });
}

/** Conversations as the reader sees them, with the unread flag for their side. */
export async function conversationViews(req: PayloadRequest, docs: Doc[], readerId: number | string): Promise<ConversationView[]> {
  const people = await loadPeople(
    req,
    docs.flatMap((doc) => [doc.customer, doc.staff]),
  );
  return docs.map((doc) => {
    const you: 'customer' | 'staff' = sameId(relId(doc.customer), readerId) ? 'customer' : 'staff';
    const last = str(doc.lastMessageAt);
    const readAt = str(you === 'customer' ? doc.customerReadAt : doc.staffReadAt);
    return {
      id: String(doc.id),
      subject: str(doc.subject) ?? 'Conversation',
      topic: (str(doc.topic) ?? 'sales') as ConversationView['topic'],
      status: (str(doc.status) ?? 'open') as ConversationView['status'],
      customer: personView(people, doc.customer) ?? { id: '', name: 'Customer', side: 'customer' },
      staff: personView(people, doc.staff),
      lastMessageAt: last,
      lastMessagePreview: str(doc.lastMessagePreview),
      unread: last !== null && (readAt === null || new Date(readAt) < new Date(last)),
      you,
    };
  });
}

