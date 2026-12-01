import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bentoVisible, membershipState, onceEach, planState, resolveModule, type BentoReaders, type Read } from './bento-sources.ts';
import type { BentoBinding } from './model.ts';
import type { RoomProject } from '../spaces/room.ts';
import type { ShowroomRoom } from '../showroom/model.ts';

const NOW = Date.parse('2026-12-01T12:00:00Z');
const ok = <T>(value: T): Read<T> => ({ ok: true, value });

const room = (id: string, name: string, handle?: string): RoomProject => ({
  id,
  name,
  notes: '',
  size: { widthMm: 4200, depthMm: 3600, heightMm: 2700 },
  measuredWith: 'manual',
  placements: handle
    ? [{ key: 'p1', productId: '7', handle, title: 'Arc Modular Sofa', materialKey: 'ivory-boucle', materials: [], footprint: { widthMm: 2400, depthMm: 1000 }, xMm: 100, yMm: 100, rotationDeg: 0 } as never]
    : [],
  sharedWithDesigner: false,
  lighting: null,
  updatedAt: '2026-11-30T09:00:00Z',
});

const showroomRoom = (slug: string, premium = false): ShowroomRoom => ({
  slug,
  title: `Room ${slug}`,
  summary: `${slug} summary`,
  hero: { kind: 'bundled', key: 'heroes/showroom-hero', alt: slug },
  pieces: [{ handle: 'drift-daybed', title: 'Drift Daybed', collection: '', image: null, model: null, widthM: 2 }],
  tour: [],
  premium,
});

function readers(overrides: Partial<BentoReaders> = {}): BentoReaders {
  return {
    signedIn: true,
    rooms: async () => ok([room('12', 'Living room', 'arc-sofa')]),
    mySlots: async () => ok([{ startsAt: '2026-11-01T10:00:00Z' }, { startsAt: '2026-12-04T15:00:00Z' }]),
    openSlots: async () => ok([{ startsAt: '2026-12-02T15:00:00Z' }]),
    showroom: async () => ok([showroomRoom('a'), showroomRoom('b', true), showroomRoom('c')]),
    product: async (handle) => ok({ title: handle, image: null, price: '$3,495' }),
    orders: async () => ok([{ id: 'order_01', displayId: '1042', status: 'On its way', total: '$4,120', pieces: 2, thumbnail: null }]),
    saved: async () => ok({ count: 3, first: { title: 'Halo', image: { kind: 'bundled', key: 'products/halo-floor-lamp-packshot', alt: 'Halo' }, price: null } }),
    when: (iso) => `when(${iso})`,
    date: (iso) => `date(${iso})`,
    now: () => NOW,
    ...overrides,
  };
}

const bind = (source: BentoBinding['source'], position: number | null = null, product: BentoBinding['product'] = null): BentoBinding => ({ source, position, product });

describe('bound bento modules', () => {
  it('fills the last room with its plan, its own link and the date it changed', async () => {
    const state = await resolveModule(bind('room-latest'), readers(), true);
    assert.equal(state.kind, 'ready');
    if (state.kind !== 'ready') return;
    assert.equal(state.fill.title, 'Living room');
    assert.equal(state.fill.href, '/spaces/12');
    assert.equal(state.fill.plan?.id, '12');
    assert.ok(state.fill.lines.includes('Changed date(2026-11-30T09:00:00Z)'));
  });

  it('prices a piece through the product read and links to it', async () => {
    const state = await resolveModule(bind('room-latest-piece'), readers(), true);
    assert.deepEqual(state.kind === 'ready' && [state.fill.title, state.fill.href, state.fill.lines], ['Arc Modular Sofa', '/products/arc-sofa', ['From $3,495']]);
  });

  it('leaves the price out when Medusa does not answer, and keeps the piece', async () => {
    const state = await resolveModule(bind('showroom-piece', 1), readers({ product: async () => ({ ok: false, failure: 'offline' }) }), false);
    assert.deepEqual(state.kind === 'ready' && [state.fill.title, state.fill.lines], ['Drift Daybed', []]);
  });

  it('reads showroom rooms by position and the first Studio+ room', async () => {
    const second = await resolveModule(bind('showroom-room', 2), readers(), false);
    assert.equal(second.kind === 'ready' && second.fill.href, '/showroom/b');
    const premium = await resolveModule(bind('showroom-premium'), readers(), false);
    assert.equal(premium.kind === 'ready' && premium.fill.title, 'Room b');
    const missing = await resolveModule(bind('showroom-room', 9), readers(), false);
    assert.equal(missing.kind, 'empty');
  });

  it('shows the next booked consultation, never a past one', async () => {
    const state = await resolveModule(bind('consultation-booked'), readers(), true);
    assert.deepEqual(state.kind === 'ready' && state.fill.lines, ['Booked for when(2026-12-04T15:00:00Z)']);
    const none = await resolveModule(bind('consultation-booked'), readers({ mySlots: async () => ok([{ startsAt: '2026-11-01T10:00:00Z' }]) }), true);
    assert.equal(none.kind, 'empty');
  });

  it('keeps the open consultation as the row invitation when signed out', async () => {
    const state = await resolveModule(bind('consultation-open'), readers({ signedIn: false }), false);
    assert.equal(state.kind, 'empty');
  });

  it('fills the current order with its number, status, total and link', async () => {
    const state = await resolveModule(bind('order-current'), readers(), true);
    assert.deepEqual(state.kind === 'ready' && [state.fill.title, state.fill.lines, state.fill.href], ['Order 1042', ['On its way', '2 pieces · $4,120'], '/orders/order_01']);
  });

  it('shows the signed-out module for a personal source without a session, and makes no read', async () => {
    let reads = 0;
    const state = await resolveModule(bind('order-current'), readers({ signedIn: false, orders: async () => (reads++, ok([])) }), true);
    assert.equal(state.kind, 'signed-out');
    assert.equal(reads, 0);
  });

  it('passes a read failure through as the module state', async () => {
    for (const failure of ['signed-out', 'offline', 'error'] as const) {
      const state = await resolveModule(bind('rooms'), readers({ rooms: async () => ({ ok: false, failure }) }), true);
      assert.equal(state.kind, failure);
    }
  });

  it('is empty when the source has nothing', async () => {
    const r = readers({ rooms: async () => ok([]), orders: async () => ok([]), saved: async () => ok({ count: 0, first: null }) });
    for (const source of ['room-latest', 'room-latest-piece', 'rooms', 'order-current', 'saved'] as const) {
      assert.equal((await resolveModule(bind(source), r, true)).kind, 'empty', source);
    }
    assert.equal((await resolveModule(bind('product'), r, false)).kind, 'empty');
  });

  it('reads each source once for the whole bento', async () => {
    let calls = 0;
    const shared = onceEach(readers({ rooms: async () => (calls++, ok([room('1', 'Den', 'arc-sofa')])) }));
    await Promise.all([resolveModule(bind('room-latest'), shared, true), resolveModule(bind('room-latest-piece'), shared, true), resolveModule(bind('rooms'), shared, true)]);
    assert.equal(calls, 1);
  });

  it('writes the store price string as it comes, and no price when the offering has none', () => {
    const ready = planState({ phase: 'ready', unconfigured: false, planName: 'Studio+', price: '$99.99' });
    assert.deepEqual(ready.kind === 'ready' && ready.fill.lines, ['$99.99 a year']);
    assert.equal(planState({ phase: 'ready', unconfigured: false, planName: 'Studio+', price: null }).kind, 'empty');
    assert.equal(planState({ phase: 'loading', unconfigured: false, planName: 'Studio+', price: null }).kind, 'loading');
    assert.equal(planState({ phase: 'error', unconfigured: false, planName: 'Studio+', price: null }).kind, 'error');
    assert.equal(planState({ phase: 'ready', unconfigured: true, planName: 'Studio+', price: '$99.99' }).kind, 'empty');
  });

  it('shows membership status words, and waits while the entitlement is checked', () => {
    assert.equal(membershipState({ checking: true, unconfigured: false, heading: 'x', detail: null }).kind, 'loading');
    const state = membershipState({ checking: false, unconfigured: false, heading: 'You are a member', detail: 'Renews December 4, 2026' });
    assert.deepEqual(state.kind === 'ready' && state.fill.lines, ['You are a member', 'Renews December 4, 2026']);
  });

  it('hides the bento when its lead source is empty, and only then', () => {
    assert.equal(bentoVisible({ kind: 'empty' }), false);
    for (const kind of ['loading', 'signed-out', 'offline', 'error'] as const) assert.equal(bentoVisible({ kind }), true);
    assert.equal(bentoVisible(null), true);
  });
});
