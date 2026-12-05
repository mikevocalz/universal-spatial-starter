// The kitchen display's rules with no React: lanes, button words, lateness.
// The ticket shape is what Medusa's GET /admin/kitchen/locations/:id/tickets
// returns (apps/medusa/src/modules/restaurant/views.ts, staffTicketView).

export type KitchenStatus = 'received' | 'accepted' | 'preparing' | 'ready' | 'handed_off' | 'rejected' | 'cancelled';
export type KitchenMode = 'dine_in' | 'takeout' | 'pickup' | 'curbside' | 'delivery';
export type KitchenAction = 'accept' | 'start' | 'ready' | 'handoff' | 'reject' | 'cancel';

export interface KitchenTicketItem {
  id: string;
  title: string;
  quantity: number;
  modifiers: readonly { group: string; name: string }[];
  note: string | null;
  status: 'active' | 'rejected';
  rejected_reason: string | null;
}

export interface KitchenTicket {
  id: string;
  display_id: number | null;
  fulfillment_mode: KitchenMode;
  handoff_detail: string | null;
  status: KitchenStatus;
  version: number;
  allowed_actions: readonly KitchenAction[];
  can_reject_items: boolean;
  timestamps: { received_at: string | null; promised_at: string | null; prep_not_before?: string | null; ready_at: string | null };
  items: readonly KitchenTicketItem[];
}

export type LaneId = 'new' | 'scheduled' | 'cooking' | 'ready';
export const LANES: readonly { id: LaneId; label: string; statuses: readonly KitchenStatus[] }[] = [
  { id: 'new', label: 'New', statuses: ['received'] },
  { id: 'scheduled', label: 'Scheduled', statuses: ['accepted'] },
  { id: 'cooking', label: 'Cooking', statuses: ['accepted', 'preparing'] },
  { id: 'ready', label: 'Ready', statuses: ['ready'] },
];

/** Tickets per lane, oldest first, so the next one to make is always on top. */
export function lanes(tickets: readonly KitchenTicket[], now = new Date()): Record<LaneId, KitchenTicket[]> {
  const out: Record<LaneId, KitchenTicket[]> = { new: [], scheduled: [], cooking: [], ready: [] };
  const waiting = (t: KitchenTicket) => t.status === 'accepted' && Date.parse(t.timestamps.prep_not_before ?? '') > now.getTime();
  const time = (t: KitchenTicket) => Date.parse(t.timestamps.received_at ?? '') || 0;
  for (const lane of LANES) {
    out[lane.id] = tickets.filter((t) => lane.statuses.includes(t.status) && (lane.id === 'scheduled' ? waiting(t) : !waiting(t)))
      .sort(lane.id === 'scheduled'
        ? (a, b) => Date.parse(a.timestamps.prep_not_before!) - Date.parse(b.timestamps.prep_not_before!)
        : (a, b) => time(a) - time(b));
  }
  return out;
}

export const MODE_LABEL: Record<KitchenMode, string> = {
  dine_in: 'Dine-in',
  takeout: 'Takeout',
  pickup: 'Pickup',
  curbside: 'Curbside',
  delivery: 'Delivery',
};

/** The words on a ticket's button for an action. Hand-over names who receives the food. */
export function actionLabel(action: KitchenAction, mode: KitchenMode): string {
  switch (action) {
    case 'accept':
      return 'Accept';
    case 'start':
      return 'Start cooking';
    case 'ready':
      return 'Mark ready';
    case 'handoff':
      return mode === 'delivery' ? 'Hand to courier' : mode === 'dine_in' ? 'Mark served' : mode === 'curbside' ? 'Brought to car' : 'Hand to customer';
    case 'reject':
      return 'Reject order';
    case 'cancel':
      return 'Cancel order';
  }
}

export const isDestructive = (action: KitchenAction) => action === 'reject' || action === 'cancel';

/** "#42" when the order has a number, else the ticket's last six characters. */
export function ticketName(ticket: Pick<KitchenTicket, 'id' | 'display_id'>): string {
  return ticket.display_id != null ? `#${ticket.display_id}` : ticket.id.slice(-6);
}

/** Whole minutes past the promised time, or 0 when on time (or no promise). Ready tickets are not late. */
export function minutesLate(ticket: Pick<KitchenTicket, 'status' | 'timestamps'>, now: Date): number {
  if (ticket.status === 'ready') return 0;
  const promised = Date.parse(ticket.timestamps.promised_at ?? '');
  if (!promised) return 0;
  return Math.max(0, Math.floor((now.getTime() - promised) / 60_000));
}

/** Whole minutes since the order arrived, for the ticket's age. */
export function minutesWaiting(ticket: Pick<KitchenTicket, 'timestamps'>, now: Date): number {
  const received = Date.parse(ticket.timestamps.received_at ?? '');
  return received ? Math.max(0, Math.floor((now.getTime() - received) / 60_000)) : 0;
}

/** One line for screen readers and the ticket header: number, mode, where, how long ago, late or not. */
export function ticketSummary(ticket: KitchenTicket, now: Date): string {
  const parts = [`Order ${ticketName(ticket)}`, MODE_LABEL[ticket.fulfillment_mode]];
  if (ticket.handoff_detail) parts.push(ticket.fulfillment_mode === 'dine_in' ? `table ${ticket.handoff_detail}` : ticket.handoff_detail);
  if (ticket.timestamps.prep_not_before && ticket.timestamps.promised_at) {
    const promised = new Date(ticket.timestamps.promised_at);
    if (Number.isFinite(promised.getTime())) parts.push(`pickup at ${new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(promised)}`);
  }
  const waiting = minutesWaiting(ticket, now);
  parts.push(waiting === 1 ? '1 minute ago' : `${waiting} minutes ago`);
  const late = minutesLate(ticket, now);
  if (late) parts.push(late === 1 ? '1 minute late' : `${late} minutes late`);
  return parts.join(', ');
}

/** A request id for one tap, kept with a queued action so a retry is recognised by the server. */
export function newRequestId(random: () => string = () => globalThis.crypto.randomUUID()): string {
  return `kds-${random()}`;
}

/** A tap waiting to reach the server (offline, or the request failed before an answer). */
export interface QueuedAction {
  ticket_id: string;
  action: KitchenAction | 'reject_items';
  expected_version: number;
  request_id: string;
  reason?: string;
  item_ids?: string[];
}

/** What to do with a queued tap after a response: done (any answer from the server) or keep it for a retry (no answer). */
export function settle(queue: readonly QueuedAction[], requestId: string, answered: boolean): QueuedAction[] {
  return answered ? queue.filter((q) => q.request_id !== requestId) : [...queue];
}
