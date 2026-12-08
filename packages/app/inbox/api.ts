/**
 * Calls to the Inbox endpoints under /payload-api (W8). Web sends the session
 * cookie; native sends the bearer token (account/auth-client*.ts,
 * payloadTransport). Every function throws an {@link InboxError} with the
 * server's message on a non-2xx answer.
 */
import { PAYLOAD_API_PATH } from '@acme/auth';
import { payloadTransport } from '../account/auth-client';
import { fetchCatalogPage } from '../storefront/catalog-query';
import type { CatalogProduct, ConsultationMoveOption, Conversation, Message, Quote, Role, RoomRef, Slot, Topic } from './types';

/** A refused or failed Inbox call. `status` 0 means the network failed before an answer. */
export class InboxError extends Error {
  // A plain field, not a parameter property: Node strips types only.
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
    this.name = 'InboxError';
  }
}

const NETWORK_MESSAGE = 'We could not reach ATELIER. Check your connection and try again.';

async function call<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const transport = payloadTransport();
  const headers: Record<string, string> = { accept: 'application/json', ...(transport.headers ? await transport.headers() : {}) };
  if (body !== undefined) headers['content-type'] = 'application/json';
  let response: Response;
  try {
    response = await fetch(`${transport.baseUrl}${PAYLOAD_API_PATH}${path}`, {
      method,
      headers,
      credentials: transport.credentials,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new InboxError(NETWORK_MESSAGE, 0);
  }
  const data = (await response.json().catch(() => ({}))) as { errors?: { message?: string }[] } & T;
  if (!response.ok) throw new InboxError(data.errors?.[0]?.message ?? `Something went wrong (${response.status}).`, response.status);
  return data;
}

/** A call to any endpoint under /payload-api, with the Inbox's transport and errors. The CRM screens use it too. */
export const payloadCall = call;

/** The signed-in person's role, or `undefined` when signed out. */
export async function fetchMyRole(): Promise<Role | undefined> {
  const data = await call<{ user?: { role?: Role } | null }>('GET', '/users/me');
  return data.user?.role ?? undefined;
}

export const listConversations = () => call<{ conversations: Conversation[] }>('GET', '/conversations/inbox').then((data) => data.conversations);

export const fetchConversation = (id: string) =>
  call<{ conversation: Conversation }>('GET', `/conversations/${encodeURIComponent(id)}/summary`).then((data) => data.conversation);

export const startConversation = (input: { topic: Topic; subject: string; body: string; customerId?: string }) =>
  call<{ conversation: Conversation }>('POST', '/conversations/start', input).then((data) => data.conversation);

export function fetchMessages(id: string, cursor?: { after?: string; before?: string }) {
  const query = new URLSearchParams();
  if (cursor?.after) query.set('after', cursor.after);
  if (cursor?.before) query.set('before', cursor.before);
  const suffix = query.size > 0 ? `?${query.toString()}` : '';
  return call<{ messages: Message[]; hasMore: boolean; readStartedAt?: string }>('GET', `/conversations/${encodeURIComponent(id)}/messages${suffix}`);
}

export type Outgoing = { body: string } | { body?: string; product: string } | { body?: string; room: string };

export const sendMessage = (id: string, message: Outgoing) =>
  call<{ message: Message }>('POST', `/conversations/${encodeURIComponent(id)}/messages`, message).then((data) => data.message);

export const markRead = (id: string) => call<{ readAt: string }>('POST', `/conversations/${encodeURIComponent(id)}/read`, {});

export const buildQuote = (input: { conversationId: string; title: string; note?: string; items: { variantId: string; quantity: number }[]; room?: string }) =>
  call<{ quote: Quote; message: Message }>('POST', '/quotes/build', input);

export const acceptQuote = (id: string) => call<{ quote: Quote }>('POST', `/quotes/${encodeURIComponent(id)}/accept`, {}).then((data) => data.quote);

export const withdrawQuote = (id: string) => call<{ quote: Quote }>('POST', `/quotes/${encodeURIComponent(id)}/withdraw`, {}).then((data) => data.quote);

export const listOpenSlots = (topic?: Topic) => call<{ slots: Slot[] }>('GET', `/consultation-slots/open${topic ? `?topic=${topic}` : ''}`).then((data) => data.slots);

export const listMySlots = () => call<{ slots: Slot[] }>('GET', '/consultation-slots/mine').then((data) => data.slots);

export const bookSlot = (id: string, note?: string, expectedRevision?: number) =>
  call<{ slot: Slot }>('POST', `/consultation-slots/${encodeURIComponent(id)}/book`, { note, expectedRevision }).then((data) => data.slot);

export const cancelSlot = (id: string, expectedRevision?: number) =>
  call<{ slot: Slot }>('POST', `/consultation-slots/${encodeURIComponent(id)}/cancel`, { expectedRevision }).then((data) => data.slot);

export const listMoveOptions = (id: string) => call<{ slots: ConsultationMoveOption[] }>('GET', `/consultation-slots/${encodeURIComponent(id)}/move-options`).then((data) => data.slots);

export const moveSlot = (source: Pick<Slot, 'id' | 'revision'>, target: ConsultationMoveOption) =>
  call<{ slot: Slot }>('POST', `/consultation-slots/${encodeURIComponent(source.id)}/move`, {
    toSlotId: target.id, expectedRevision: source.revision, expectedTargetRevision: target.revision,
  }).then((data) => data.slot);

/** An advisor offers a time. Goes through the collection's own create, which forces the advisor to the caller. */
export const offerSlot = (input: { startsAt: string; endsAt: string; note?: string }) => call<{ doc: { id: number | string } }>('POST', '/consultation-slots', input);

export const joinCall = (id: string) => call<{ fishjamId: string; peerToken: string }>('POST', `/consultation-slots/${encodeURIComponent(id)}/join`, {});

/** Published products with their Medusa variants, for the share and quote pickers. */
export async function searchCatalog(term: string): Promise<CatalogProduct[]> {
  const q = term.trim().slice(0, 120);
  if (q.length < 2) return [];
  const { products } = await fetchCatalogPage({ query: q, categoryId: '', order: 'relevance' }, 0);
  const ids = products.map((product) => product.id);
  if (!ids.length) return [];
  const query = new URLSearchParams({
    limit: String(ids.length), depth: '0', 'select[title]': 'true', 'select[variants]': 'true',
    'select[medusaId]': 'true', 'where[medusaId][in]': ids.join(','),
    'where[_status][equals]': 'published',
  });
  // Payload supplies the conversation relationship ID, under existing session ACLs.
  const data = await call<{ docs: { id: number | string; medusaId: string; title: string; variants?: { title: string; medusaId: string }[] | null }[] }>('GET', `/products?${query.toString()}`);
  const byMedusaId = new Map(data.docs.map((doc) => [doc.medusaId, doc]));
  return products.flatMap((product) => {
    const doc = byMedusaId.get(product.id);
    if (!doc) return [];
    const liveVariants = new Set(product.variants?.map((variant) => variant.id));
    return [{ id: String(doc.id), title: product.title, variants: (doc.variants ?? [])
      .filter((variant) => liveVariants.has(variant.medusaId))
      .map((variant) => ({ title: variant.title, medusaId: variant.medusaId })) }];
  });
}

/** The thread customer's room projects, newest first, for the room share and the quote's "built from". */
export async function listCustomerRooms(customerId: string): Promise<RoomRef[]> {
  const query = new URLSearchParams({ limit: '20', depth: '0', sort: '-updatedAt', 'select[name]': 'true', 'where[owner][equals]': customerId });
  const data = await call<{ docs: { id: number | string; name: string }[] }>('GET', `/room-projects?${query.toString()}`);
  return data.docs.map((doc) => ({ id: String(doc.id), title: doc.name }));
}

/** Registers this device's Expo push token for the signed-in user. */
export const registerPushToken = (token: string, platform: 'ios' | 'android') => call<{ ok: true }>('POST', '/push-tokens/register', { token, platform });

export type ConciergeTextTurn = { requestId: string; prompt: string; reply: string; createdAt: string };
export const fetchConciergeText = () => call<{ available: boolean; turns: ConciergeTextTurn[] }>('GET', '/atelier-concierge/text');
export const sendConciergeText = async (message: { prompt: string; requestId: string; language: string }) =>
  (await call<{ turn: ConciergeTextTurn }>('POST', '/atelier-concierge/text', { ...message, consent: true })).turn;
export const clearConciergeText = () => call<{ cleared: true }>('DELETE', '/atelier-concierge/text');

/** Whether the concierge video avatar is switched on for this deployment. Customers only. */
export const fetchConciergeAvatar = () => call<{ available: boolean }>('GET', '/atelier-concierge/avatar');
/** Starts a concierge video session: a room URL and a participant token, valid for 60 seconds. */
export const startConciergeAvatar = () => call<{ url: string; token: string }>('POST', '/atelier-concierge/avatar');
