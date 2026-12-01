/**
 * The bento register (master prompt W1; docs/design/STORE-CONTRACT.md §5) as
 * data checks. `BentoGrid` throws on these in development, and the Payload
 * Bento block (W5) runs the same checks server-side, so this file imports no
 * React or React Native.
 *
 * Layout model. Spans sit on a 12-column desktop grid, read in module order
 * and packed into bands. The first module of a band sets the band's height in
 * rows. Each later module either opens a new column beside the last one, or,
 * while the last column is shorter than the band, stacks under it at the same
 * width. A band closes when its columns add up to exactly 12. B1 packs as:
 *
 *   band 1 (2 rows): [ room 7x2 ] [ material 5x1 / delivery 5x1 ]
 *   band 2 (1 row):  [ walnut 4x1 ] [ dining 8x1 ]
 *
 * Bands render as flex rows and columns as flex columns, which React Native
 * can draw without CSS grid.
 *
 * Placement (at most two bentos per route, never adjacent) is checked over
 * source files by placement.test.ts.
 */

export type BentoRegisterId = 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B6' | 'B7';

export const BENTO_REGISTER: readonly BentoRegisterId[] = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7'];

export const BENTO_COLUMNS = 12;
export const BENTO_MAX_ROWS = 3;
export const BENTO_MIN_MODULES = 4;
export const BENTO_MAX_MODULES = 7;

export interface BentoAction {
  readonly label: string;
  readonly href: string;
}

export interface BentoModuleSpec {
  readonly id: string;
  /** Size on the 12-column desktop grid. */
  readonly span: { readonly cols: number; readonly rows: number };
  readonly dominant?: boolean;
  /** Position in the single column below `md`; the modules' values are a permutation of 1..n. */
  readonly compactOrder: number;
  readonly action: BentoAction;
}

export interface BentoSpec {
  readonly register: BentoRegisterId;
  readonly modules: readonly BentoModuleSpec[];
}

export interface BentoColumn {
  readonly cols: number;
  /** Module ids stacked top to bottom. */
  readonly ids: readonly string[];
}

export interface BentoBand {
  readonly rows: number;
  readonly columns: readonly BentoColumn[];
}

const area = (m: BentoModuleSpec) => m.span.cols * m.span.rows;

const validSpan = ({ span }: BentoModuleSpec) =>
  Number.isInteger(span.cols) &&
  Number.isInteger(span.rows) &&
  span.cols >= 1 &&
  span.cols <= BENTO_COLUMNS &&
  span.rows >= 1 &&
  span.rows <= BENTO_MAX_ROWS;

/**
 * Packs modules into bands. `problems` is empty when the spans tile the grid;
 * packing stops at the first problem, since later positions depend on it.
 */
export function bentoLayout(modules: readonly BentoModuleSpec[]): { bands: BentoBand[]; problems: string[] } {
  const bands: { rows: number; columns: { cols: number; ids: string[]; filled: number }[] }[] = [];
  const fail = (problem: string) => ({ bands: [], problems: [problem] });
  let band: (typeof bands)[number] | null = null;
  let used = 0;

  for (const m of modules) {
    if (!validSpan(m)) return fail(`"${m.id}" has an invalid span, so the grid cannot be laid out`);
    const { cols, rows } = m.span;
    if (!band) {
      band = { rows, columns: [] };
      bands.push(band);
      used = 0;
    }
    const last = band.columns.at(-1);
    if (last && last.filled < band.rows) {
      if (cols !== last.cols) {
        return fail(`"${m.id}" is ${cols} columns wide but stacks under "${last.ids[0]}", which is ${last.cols}`);
      }
      if (last.filled + rows > band.rows) {
        return fail(`"${m.id}" (${rows} rows) does not fit under "${last.ids.at(-1)}": the band is ${band.rows} rows tall and ${last.filled} are filled`);
      }
      last.ids.push(m.id);
      last.filled += rows;
    } else {
      if (used + cols > BENTO_COLUMNS) {
        return fail(`"${m.id}" (${cols} columns) overflows the 12-column row: ${used} already used`);
      }
      if (rows > band.rows) {
        return fail(`"${m.id}" is ${rows} rows tall, taller than its band (${band.rows}); put the taller module first in the band`);
      }
      band.columns.push({ cols, ids: [m.id], filled: rows });
      used += cols;
    }
    const open = band.columns.at(-1);
    if (used === BENTO_COLUMNS && open && open.filled === band.rows) band = null;
  }

  if (band) {
    const open = band.columns.at(-1);
    if (open && open.filled < band.rows) {
      return fail(`the column under "${open.ids[0]}" fills ${open.filled} of the band's ${band.rows} rows`);
    }
    return fail(`the row ending at "${open?.ids.at(-1)}" fills ${used} of 12 columns`);
  }

  return {
    bands: bands.map((b) => ({ rows: b.rows, columns: b.columns.map(({ cols, ids }) => ({ cols, ids })) })),
    problems: [],
  };
}

/** Every register rule the spec breaks, worded for the editor who wrote it. Empty means valid. */
export function bentoProblems(spec: BentoSpec): string[] {
  const { register, modules } = spec;
  const problems: string[] = [];

  if (!BENTO_REGISTER.includes(register)) problems.push(`register "${register}" is not one of B1 to B7`);

  const n = modules.length;
  if (n < BENTO_MIN_MODULES || n > BENTO_MAX_MODULES) {
    problems.push(`${register} has ${n} modules; a bento needs ${BENTO_MIN_MODULES} to ${BENTO_MAX_MODULES}`);
  }

  const seen = new Set<string>();
  for (const m of modules) {
    if (!m.id.trim()) problems.push('a module has no id');
    else if (seen.has(m.id)) problems.push(`module id "${m.id}" is used more than once`);
    seen.add(m.id);
    if (!validSpan(m)) {
      problems.push(`"${m.id}" span must be whole numbers: 1 to ${BENTO_COLUMNS} columns, 1 to ${BENTO_MAX_ROWS} rows; got ${m.span.cols}x${m.span.rows}`);
    }
    if (!m.action.label.trim()) problems.push(`"${m.id}" has no action label`);
    if (!m.action.href.trim()) problems.push(`"${m.id}" has no action href`);
  }

  const dominant = modules.filter((m) => m.dominant);
  if (dominant.length !== 1) {
    problems.push(`exactly one module must be dominant; found ${dominant.length}`);
  } else {
    const lead = dominant[0]!;
    for (const m of modules) {
      if (m !== lead && area(m) >= area(lead)) {
        problems.push(`dominant "${lead.id}" (${area(lead)} cells) must be larger than every other module; "${m.id}" has ${area(m)}`);
      }
    }
  }

  const [first, ...rest] = modules;
  if (first && rest.length > 0 && rest.every((m) => m.span.cols === first.span.cols && m.span.rows === first.span.rows)) {
    problems.push(`every module has the same span (${first.span.cols}x${first.span.rows}); a bento needs asymmetric spans`);
  }

  const orders = modules.map((m) => m.compactOrder);
  const sorted = [...orders].sort((a, b) => a - b);
  if (!sorted.every((value, i) => value === i + 1)) {
    problems.push(`compactOrder must be a permutation of 1 to ${n}; got [${orders.join(', ')}]`);
  }

  if (modules.every(validSpan)) problems.push(...bentoLayout(modules).problems);

  return problems;
}

/** Modules in their compact single-column order. Assumes a spec that passed `bentoProblems`. */
export function compactSequence<M extends BentoModuleSpec>(modules: readonly M[]): M[] {
  return [...modules].sort((a, b) => a.compactOrder - b.compactOrder);
}

/**
 * The module sizes an editor can pick in the Payload Bento block. Editors
 * choose a size, never a raw span, so every module is one the grid was
 * designed for; the block's validation then runs {@link bentoProblems}.
 */
export const BENTO_SIZES = {
  '7x2': { cols: 7, rows: 2, label: 'Lead, 7 columns by 2 rows' },
  '8x2': { cols: 8, rows: 2, label: 'Lead, 8 columns by 2 rows' },
  '6x2': { cols: 6, rows: 2, label: 'Tall, 6 columns by 2 rows' },
  '4x2': { cols: 4, rows: 2, label: 'Tall, 4 columns by 2 rows' },
  '12x1': { cols: 12, rows: 1, label: 'Full width, 1 row' },
  '8x1': { cols: 8, rows: 1, label: 'Wide, 8 columns' },
  '6x1': { cols: 6, rows: 1, label: 'Half, 6 columns' },
  '5x1': { cols: 5, rows: 1, label: 'Side, 5 columns' },
  '4x1': { cols: 4, rows: 1, label: 'Third, 4 columns' },
  '3x1': { cols: 3, rows: 1, label: 'Quarter, 3 columns' },
} as const;

export type BentoSize = keyof typeof BENTO_SIZES;

export const isBentoSize = (value: unknown): value is BentoSize => typeof value === 'string' && Object.hasOwn(BENTO_SIZES, value);

/**
 * Where a bento module's content comes from. `editorial` is the row itself
 * (title, body, photograph). Every other source is a read path that already
 * exists in the repo; the module fills from it at render time and its row
 * keeps the title, the body shown while the source is empty, and the
 * fallback action. A `personal` source reads the signed-in person's data and
 * shows a signed-out module when there is no session.
 */
export const BENTO_SOURCES = {
  editorial: { label: 'Editorial: this row', personal: false, readPath: 'the Bento block row: title, body, image, action' },
  'room-latest': { label: 'Your last room', personal: true, readPath: 'listRooms()[0] (packages/app/spaces/rooms-client.ts), drawn with FloorPlan' },
  'room-latest-piece': { label: 'A piece in your last room', personal: true, readPath: 'listRooms()[0].placements[0]; price from Medusa products.byHandle' },
  rooms: { label: 'Your rooms', personal: true, readPath: 'listRooms(): count and newest name' },
  'consultation-booked': { label: 'Your next consultation', personal: true, readPath: 'listMySlots() (packages/app/inbox/api.ts)' },
  'consultation-open': { label: 'Next open consultation', personal: false, readPath: 'listOpenSlots() (packages/app/inbox/api.ts)' },
  'showroom-room': { label: 'Showroom room by position', personal: false, readPath: 'fetchShowroom()[position - 1] (packages/app/showroom/model.ts)' },
  'showroom-piece': { label: 'First piece of a showroom room', personal: false, readPath: 'fetchShowroom()[position - 1].pieces[0]; price from Medusa products.byHandle' },
  'showroom-premium': { label: 'First Studio+ showroom room', personal: false, readPath: 'fetchShowroom(): first room with premium true' },
  product: { label: 'A chosen product', personal: false, readPath: 'the row product relationship; price from Medusa products.byHandle' },
  'order-current': { label: 'Your current order', personal: true, readPath: 'Medusa orders.list()[0] (packages/commerce/storefront/client.ts)' },
  saved: { label: 'Your saved pieces', personal: true, readPath: 'wishlists/mine; first packshot from Medusa products.byIds' },
  membership: { label: 'Your Studio+ membership', personal: false, readPath: "useEntitlement('studio_plus') (packages/entitlements)" },
  'studio-plus-join': { label: 'Studio+ plan and price', personal: false, readPath: 'useMembership offering: the annual package priceString' },
} as const;

export type BentoSourceId = keyof typeof BENTO_SOURCES;

export const isBentoSource = (value: unknown): value is BentoSourceId => typeof value === 'string' && Object.hasOwn(BENTO_SOURCES, value);

/** Sources that read a showroom room by its position in the merchandiser's order. */
export const POSITIONED_SOURCES: readonly BentoSourceId[] = ['showroom-room', 'showroom-piece'];

/** A bento module row as the CMS stores it. Unknown values come through as they are and fail {@link bentoProblems}. */
export interface BentoRow {
  readonly moduleId?: unknown;
  readonly size?: unknown;
  readonly dominant?: unknown;
  readonly source?: unknown;
  /** Position in the phone column. Unset, the row order is the phone order. */
  readonly compactOrder?: unknown;
  readonly action?: { readonly label?: unknown; readonly href?: unknown } | null;
}

/** A row with the fields {@link bentoSourceProblems} reads. */
export interface BentoSourceRow extends BentoRow {
  readonly image?: unknown;
  readonly sourcePosition?: unknown;
  readonly product?: unknown;
}

const blank = (value: unknown) => value === undefined || value === null || value === '';

/**
 * Problems with the rows' sources, beyond the layout checks: an editorial row
 * needs a photograph, a positioned source a position, a product source a
 * product. The Payload Bento block runs this beside {@link bentoProblems}.
 */
export function bentoSourceProblems(rows: readonly BentoSourceRow[]): string[] {
  const problems: string[] = [];
  for (const [index, row] of rows.entries()) {
    const id = typeof row.moduleId === 'string' && row.moduleId ? `"${row.moduleId}"` : `row ${index + 1}`;
    const source = blank(row.source) ? 'editorial' : row.source;
    if (!isBentoSource(source)) {
      problems.push(`${id} has an unknown source "${String(source)}"`);
      continue;
    }
    if (source === 'editorial' && blank(row.image)) problems.push(`${id} is editorial and needs a photograph`);
    if (POSITIONED_SOURCES.includes(source) && !(typeof row.sourcePosition === 'number' && Number.isInteger(row.sourcePosition) && row.sourcePosition >= 1)) {
      problems.push(`${id} reads a showroom room and needs its position, 1 or more`);
    }
    if (source === 'product' && blank(row.product)) problems.push(`${id} reads a product and needs one chosen`);
  }
  return problems;
}

/**
 * Saved module rows as the register reads them. A row without `compactOrder`
 * takes its row position, so a bento that sets none shows phones the row order;
 * one that sets some must set a permutation of 1..n, which {@link bentoProblems} checks.
 */
export function bentoSpecFromRows(rows: readonly BentoRow[]): BentoModuleSpec[] {
  return rows.map((row, index) => {
    const size = isBentoSize(row.size) ? BENTO_SIZES[row.size] : { cols: 0, rows: 0 };
    return {
      id: typeof row.moduleId === 'string' ? row.moduleId : '',
      span: { cols: size.cols, rows: size.rows },
      dominant: row.dominant === true,
      compactOrder: typeof row.compactOrder === 'number' ? row.compactOrder : index + 1,
      action: { label: typeof row.action?.label === 'string' ? row.action.label : '', href: typeof row.action?.href === 'string' ? row.action.href : '' },
    };
  });
}

/** A register module as STORE-CONTRACT.md §5 defines it: the spec plus where its content comes from. */
export interface BentoModuleDefinition extends BentoModuleSpec {
  /** The Payload field or Medusa read path that fills the module. Every one named here exists in the repo. */
  readonly source: string;
  /** The {@link BENTO_SOURCES} entry a Bento block row sets to fill this module. */
  readonly bind: BentoSourceId;
}

export interface BentoDefinition {
  readonly register: BentoRegisterId;
  /** The route the bento sits on, and where on it. */
  readonly route: string;
  readonly modules: readonly BentoModuleDefinition[];
}

/**
 * B4 to B7, in desktop reading order, exactly as STORE-CONTRACT.md §5 lists
 * them. Bracketed segments in an href (`[id]`, `[slug]`, `[handle]`) are filled
 * by the screen from the module's source. Every span is a {@link BENTO_SIZES}
 * entry, so an editor can rebuild each one in the Payload Bento block.
 */
export const BENTO_DEFINITIONS: Readonly<Record<'B4' | 'B5' | 'B6' | 'B7', BentoDefinition>> = {
  B4: {
    register: 'B4',
    route: '/spaces, signed in with at least one room, above the room list',
    modules: [
      { id: 'last-room', bind: 'room-latest', span: { cols: 8, rows: 2 }, dominant: true, compactOrder: 1, action: { label: 'Open this room', href: '/spaces/[id]' }, source: 'listRooms()[0] (packages/app/spaces/rooms-client.ts, sort=-updatedAt): name, widthMm x depthMm, placements drawn by FloorPlan, updatedAt' },
      { id: 'new-room', bind: 'editorial', span: { cols: 4, rows: 1 }, compactOrder: 3, action: { label: 'Start a room', href: '/spaces/new' }, source: 'Bento block row on the pages doc "spaces": title, body, image' },
      { id: 'designer', bind: 'consultation-booked', span: { cols: 4, rows: 1 }, compactOrder: 4, action: { label: 'Book a designer', href: '/consultations' }, source: 'room-projects.sharedWithDesigner on the last room; listMySlots() (packages/app/inbox/api.ts) for the next booked startsAt' },
      { id: 'room-piece', bind: 'room-latest-piece', span: { cols: 4, rows: 1 }, compactOrder: 2, action: { label: 'See the piece', href: '/products/[handle]' }, source: 'room-projects.placements[0].product: products.gallery[0].image, title; price from Medusa products.byHandle through formatMoney' },
      { id: 'showroom-room', bind: 'showroom-room', span: { cols: 8, rows: 1 }, compactOrder: 5, action: { label: 'Walk a finished room', href: '/showroom/[slug]' }, source: 'fetchShowroom()[0] (packages/app/showroom/model.ts): showroom-rooms.hero, title' },
    ],
  },
  B5: {
    register: 'B5',
    route: '/showroom, with three or more published rooms, above the room list',
    modules: [
      { id: 'lead-room', bind: 'showroom-room', span: { cols: 7, rows: 2 }, dominant: true, compactOrder: 1, action: { label: 'Walk the room', href: '/showroom/[slug]' }, source: 'fetchShowroom()[0]: showroom-rooms.hero, title, summary' },
      { id: 'lead-piece', bind: 'showroom-piece', span: { cols: 5, rows: 1 }, compactOrder: 2, action: { label: 'See the piece', href: '/products/[handle]' }, source: 'showroom-rooms.pieces[0] of the lead room: products.gallery[0].image, title; price from Medusa products.byHandle through formatMoney' },
      { id: 'second-room', bind: 'showroom-room', span: { cols: 5, rows: 1 }, compactOrder: 3, action: { label: 'Walk the room', href: '/showroom/[slug]' }, source: 'fetchShowroom()[1]: showroom-rooms.hero, title' },
      { id: 'third-room', bind: 'showroom-room', span: { cols: 4, rows: 1 }, compactOrder: 5, action: { label: 'Walk the room', href: '/showroom/[slug]' }, source: 'fetchShowroom()[2]: showroom-rooms.hero, title' },
      { id: 'consultation', bind: 'consultation-open', span: { cols: 8, rows: 1 }, compactOrder: 4, action: { label: 'Book a consultation', href: '/consultations' }, source: 'Bento block row on the pages doc "showroom": title, body, image; signed in, listOpenSlots() for the next open startsAt' },
    ],
  },
  B6: {
    register: 'B6',
    route: '/account, signed in with at least one order, above the details rows',
    modules: [
      { id: 'current-order', bind: 'order-current', span: { cols: 8, rows: 2 }, dominant: true, compactOrder: 1, action: { label: 'See the order', href: '/orders/[id]' }, source: 'Medusa orders.list()[0] (packages/commerce/storefront/client.ts): display_id, status, fulfillment_status, items[].thumbnail, total through formatMoney; orders.status(id) for deliveries' },
      { id: 'consultation', bind: 'consultation-booked', span: { cols: 4, rows: 1 }, compactOrder: 2, action: { label: 'See your consultations', href: '/consultations' }, source: 'listMySlots(): next startsAt, endsAt' },
      { id: 'saved', bind: 'saved', span: { cols: 4, rows: 1 }, compactOrder: 3, action: { label: 'See saved pieces', href: '/wishlist' }, source: 'wishlists.items[].productId; Medusa products.byIds for the first packshot' },
      { id: 'rooms', bind: 'rooms', span: { cols: 6, rows: 1 }, compactOrder: 4, action: { label: 'Open your rooms', href: '/spaces' }, source: 'listRooms(): count and the newest name' },
      { id: 'membership', bind: 'membership', span: { cols: 6, rows: 1 }, compactOrder: 5, action: { label: 'Manage Studio+', href: '/account/membership' }, source: 'useEntitlement("studio_plus") (packages/entitlements/src/hooks.ts): active, expiresAt, willRenew' },
    ],
  },
  B7: {
    register: 'B7',
    route: '/studio-plus, under the opening statement',
    modules: [
      { id: 'room-editor', bind: 'editorial', span: { cols: 8, rows: 2 }, dominant: true, compactOrder: 1, action: { label: 'Start a room', href: '/spaces/new' }, source: 'Bento block row on the pages doc "studio-plus": title, body, image; membership-plans.features ("Unlimited room projects")' },
      { id: 'join', bind: 'studio-plus-join', span: { cols: 4, rows: 1 }, compactOrder: 2, action: { label: 'Join Studio+', href: '/account/membership/plans' }, source: 'membership-plans.name; price is the store string offering.packages[].priceString from useMembership (packages/entitlements), never computed' },
      { id: 'lighting', bind: 'editorial', span: { cols: 4, rows: 1 }, compactOrder: 3, action: { label: 'Light a room by the hour', href: '/products/[handle]/configure' }, source: 'Bento block row: title, body, image (the configurator lighting gate, featureId "lighting")' },
      { id: 'export', bind: 'editorial', span: { cols: 4, rows: 1 }, compactOrder: 5, action: { label: 'Open your rooms', href: '/spaces' }, source: 'membership-plans.features ("Room project export"); Bento block row image' },
      { id: 'step-in', bind: 'showroom-premium', span: { cols: 8, rows: 1 }, compactOrder: 4, action: { label: 'Step into a room', href: '/showroom/[slug]' }, source: 'fetchShowroom(): first room with showroom-rooms.premium true; hero, title' },
    ],
  },
};
