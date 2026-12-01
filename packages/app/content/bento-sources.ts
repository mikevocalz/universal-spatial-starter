// Fills bound bento modules from the store's existing read paths
// (BENTO_SOURCES in packages/ui/bento/rules.ts). The reads are injected, so
// this module imports no React and no transport: BentoSection.tsx wires the
// real ones, and bento-sources.test.ts wires fakes. Nothing here makes a value
// up. A source with nothing to show is `empty`, and the module falls back to
// the words its Bento block row carries.
import { roomSummary, type RoomProject } from '../spaces/room.ts';
import type { ShowroomRoom } from '../showroom/model.ts';
import type { BentoBinding, ImageRef } from './model.ts';
import { bentoCopy } from '../copy/bento.ts';

/** A read's failure in the terms a module shows. */
export type ReadFailure = 'signed-out' | 'offline' | 'error';
export type Read<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly failure: ReadFailure };

/** What a ready module draws. Every field comes from a read; `href` replaces the row's fallback action. */
export interface ModuleFill {
  readonly title: string | null;
  readonly lines: readonly string[];
  readonly image: ImageRef | null;
  /** The room to draw as a plan instead of a photograph. */
  readonly plan: RoomProject | null;
  readonly href: string | null;
}

/** The six states of a bound module. */
export type ModuleState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly fill: ModuleFill }
  | { readonly kind: 'empty' }
  | { readonly kind: 'signed-out' }
  | { readonly kind: 'offline' }
  | { readonly kind: 'error' };

export interface ProductSummary {
  readonly title: string;
  readonly image: ImageRef | null;
  /** Already formatted by formatMoney; null when Medusa has no price for it. */
  readonly price: string | null;
}

export interface SlotSummary {
  readonly startsAt: string;
}

export interface OrderSummary {
  readonly id: string;
  readonly displayId: string;
  /** Plain words, from ordersCopy.status. */
  readonly status: string;
  /** Already formatted by formatMoney, or null. */
  readonly total: string | null;
  readonly pieces: number;
  readonly thumbnail: ImageRef | null;
}

export interface SavedSummary {
  readonly count: number;
  readonly first: ProductSummary | null;
}

/** The reads a bento may need. Each is called at most once per bento (see {@link onceEach}). */
export interface BentoReaders {
  readonly signedIn: boolean;
  readonly rooms: () => Promise<Read<readonly RoomProject[]>>;
  readonly mySlots: () => Promise<Read<readonly SlotSummary[]>>;
  readonly openSlots: () => Promise<Read<readonly SlotSummary[]>>;
  readonly showroom: () => Promise<Read<readonly ShowroomRoom[]>>;
  /** A product by handle with its Medusa price; null when Medusa has no such product. */
  readonly product: (handle: string) => Promise<Read<ProductSummary | null>>;
  readonly orders: () => Promise<Read<readonly OrderSummary[]>>;
  readonly saved: () => Promise<Read<SavedSummary>>;
  /** "Today 3:00 PM", "Tue, 4 Dec 3:00 PM". */
  readonly when: (iso: string) => string;
  /** "December 4, 2026". */
  readonly date: (iso: string) => string;
  readonly now: () => number;
}

/** Shares each read across the modules of one bento, so five modules over the same rooms list make one request. */
export function onceEach(readers: BentoReaders): BentoReaders {
  const cache = new Map<string, Promise<unknown>>();
  const once = <T>(key: string, read: () => Promise<T>): Promise<T> => {
    let hit = cache.get(key) as Promise<T> | undefined;
    if (!hit) {
      hit = read();
      cache.set(key, hit);
    }
    return hit;
  };
  return {
    ...readers,
    rooms: () => once('rooms', readers.rooms),
    mySlots: () => once('mySlots', readers.mySlots),
    openSlots: () => once('openSlots', readers.openSlots),
    showroom: () => once('showroom', readers.showroom),
    product: (handle) => once(`product:${handle}`, () => readers.product(handle)),
    orders: () => once('orders', readers.orders),
    saved: () => once('saved', readers.saved),
  };
}

const fill = (partial: Partial<ModuleFill>): ModuleState => ({ kind: 'ready', fill: { title: null, lines: [], image: null, plan: null, href: null, ...partial } });
const failed = (failure: ReadFailure): ModuleState => ({ kind: failure });

function nextSlot(slots: readonly SlotSummary[], now: number): SlotSummary | null {
  const upcoming = slots.filter((s) => Date.parse(s.startsAt) > now).sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return upcoming[0] ?? null;
}

async function pieceFill(readers: BentoReaders, handle: string, title: string, image: ImageRef | null): Promise<ModuleState> {
  const product = await readers.product(handle);
  // A failed price read still shows the piece, which came from Payload; the price is left out, never guessed.
  const summary = product.ok ? product.value : null;
  return fill({
    title: title || summary?.title || null,
    image: image ?? summary?.image ?? null,
    lines: summary?.price ? [bentoCopy.priceFrom(summary.price)] : [],
    href: `/products/${encodeURIComponent(handle)}`,
  });
}

async function showroomAt(readers: BentoReaders, position: number | null): Promise<Read<ShowroomRoom | null>> {
  const rooms = await readers.showroom();
  if (!rooms.ok) return rooms;
  return { ok: true, value: position !== null && position >= 1 ? rooms.value[position - 1] ?? null : null };
}

/**
 * The state of one bound module once its reads settle. Personal sources show
 * `signed-out` without asking the server when there is no session. Editorial,
 * membership and studio-plus-join modules are not read here (the first is the
 * row, the other two come from the entitlements store; see
 * {@link membershipState} and {@link planState}).
 */
export async function resolveModule(binding: BentoBinding, readers: BentoReaders, personal: boolean): Promise<ModuleState> {
  if (personal && !readers.signedIn) return { kind: 'signed-out' };
  switch (binding.source) {
    case 'room-latest': {
      const rooms = await readers.rooms();
      if (!rooms.ok) return failed(rooms.failure);
      const room = rooms.value[0];
      if (!room?.id) return { kind: 'empty' };
      const lines = [roomSummary(room)];
      if (room.updatedAt) lines.push(bentoCopy.changed(readers.date(room.updatedAt)));
      if (room.sharedWithDesigner) lines.push(bentoCopy.sharedWithDesigner);
      return fill({ title: room.name, lines, plan: room, href: `/spaces/${encodeURIComponent(room.id)}` });
    }
    case 'room-latest-piece': {
      const rooms = await readers.rooms();
      if (!rooms.ok) return failed(rooms.failure);
      const placement = rooms.value[0]?.placements[0];
      if (!placement?.handle) return { kind: 'empty' };
      return pieceFill(readers, placement.handle, placement.title, null);
    }
    case 'rooms': {
      const rooms = await readers.rooms();
      if (!rooms.ok) return failed(rooms.failure);
      const newest = rooms.value[0];
      if (!newest) return { kind: 'empty' };
      return fill({ lines: [bentoCopy.roomCount(rooms.value.length), bentoCopy.newestRoom(newest.name)] });
    }
    case 'consultation-booked': {
      const slots = await readers.mySlots();
      if (!slots.ok) return failed(slots.failure);
      const next = nextSlot(slots.value, readers.now());
      return next ? fill({ lines: [bentoCopy.booked(readers.when(next.startsAt))] }) : { kind: 'empty' };
    }
    case 'consultation-open': {
      // Open times are listed to signed-in customers only; signed out, the row's own invitation stands.
      if (!readers.signedIn) return { kind: 'empty' };
      const slots = await readers.openSlots();
      if (!slots.ok) return slots.failure === 'signed-out' ? { kind: 'empty' } : failed(slots.failure);
      const next = nextSlot(slots.value, readers.now());
      return next ? fill({ lines: [bentoCopy.nextOpen(readers.when(next.startsAt))] }) : { kind: 'empty' };
    }
    case 'showroom-room':
    case 'showroom-premium': {
      let room: ShowroomRoom | null;
      if (binding.source === 'showroom-room') {
        const found = await showroomAt(readers, binding.position);
        if (!found.ok) return failed(found.failure);
        room = found.value;
      } else {
        const rooms = await readers.showroom();
        if (!rooms.ok) return failed(rooms.failure);
        room = rooms.value.find((r) => r.premium) ?? null;
      }
      if (!room) return { kind: 'empty' };
      const lines = [room.summary, room.premium ? bentoCopy.premiumRoom : ''].filter(Boolean);
      return fill({ title: room.title, lines, image: room.hero, href: `/showroom/${encodeURIComponent(room.slug)}` });
    }
    case 'showroom-piece': {
      const found = await showroomAt(readers, binding.position);
      if (!found.ok) return failed(found.failure);
      const piece = found.value?.pieces[0];
      if (!piece) return { kind: 'empty' };
      return pieceFill(readers, piece.handle, piece.title, piece.image);
    }
    case 'product': {
      const card = binding.product;
      if (!card) return { kind: 'empty' };
      return pieceFill(readers, card.handle, card.title, card.image);
    }
    case 'order-current': {
      const orders = await readers.orders();
      if (!orders.ok) return failed(orders.failure);
      const order = orders.value[0];
      if (!order) return { kind: 'empty' };
      const lines = [order.status, [bentoCopy.pieces(order.pieces), order.total].filter(Boolean).join(' · ')].filter(Boolean);
      return fill({ title: bentoCopy.order(order.displayId), lines, image: order.thumbnail, href: `/orders/${encodeURIComponent(order.id)}` });
    }
    case 'saved': {
      const saved = await readers.saved();
      if (!saved.ok) return failed(saved.failure);
      if (saved.value.count === 0) return { kind: 'empty' };
      return fill({ lines: [bentoCopy.savedCount(saved.value.count)], image: saved.value.first?.image ?? null });
    }
    case 'editorial':
    case 'membership':
    case 'studio-plus-join':
      return { kind: 'empty' };
  }
}

/** The Studio+ module from the entitlement view: the status words the membership screen already uses. */
export function membershipState(input: { readonly checking: boolean; readonly unconfigured: boolean; readonly heading: string; readonly detail: string | null }): ModuleState {
  if (input.checking) return { kind: 'loading' };
  if (input.unconfigured) return { kind: 'empty' };
  return fill({ lines: [input.heading, input.detail ?? ''].filter(Boolean) });
}

/**
 * The join module from the RevenueCat offering. The price is the store's
 * `priceString` for the annual package, written as it comes; with no price
 * the module keeps the row's words and the action to the plans page.
 */
export function planState(input: { readonly phase: 'idle' | 'loading' | 'ready' | 'unavailable' | 'error'; readonly unconfigured: boolean; readonly planName: string; readonly price: string | null }): ModuleState {
  if (input.unconfigured || input.phase === 'unavailable') return { kind: 'empty' };
  if (input.phase === 'idle' || input.phase === 'loading') return { kind: 'loading' };
  if (input.phase === 'error') return { kind: 'error' };
  if (!input.price) return { kind: 'empty' };
  return fill({ title: input.planName, lines: [bentoCopy.perYear(input.price)] });
}

/**
 * Whether the bento is drawn at all. The register has no partial version, so
 * a lead module whose source has nothing (no rooms, no orders, no showroom
 * room) leaves the route's own list or empty state to carry the page.
 */
export function bentoVisible(lead: ModuleState | null): boolean {
  return lead === null || lead.kind !== 'empty';
}
