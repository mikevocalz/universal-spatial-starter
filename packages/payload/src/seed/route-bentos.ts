// The `pages` docs that carry B4 to B7 (docs/design/STORE-CONTRACT.md §5):
// "spaces", "showroom", "account" and "studio-plus". Each screen draws the
// first bento on its page (packages/app/content/RouteBento.tsx). Bound rows
// fill from the store when the page is drawn; their body is what the module
// says while the source has nothing, and their action is the fallback until
// the source names its own page. Rows are in desktop order; `compactOrder`
// sets the phone order the contract gives.
import type { ImageKey } from '@acme/assets/images/keys';
import type { BentoSourceId } from '@acme/ui/bento/rules';

type Id = number | string;

export interface SeedModule {
  readonly moduleId: string;
  readonly size: string;
  readonly dominant?: boolean;
  /** Phone position, from STORE-CONTRACT.md §5. */
  readonly compactOrder: number;
  readonly source: BentoSourceId;
  readonly sourcePosition?: number;
  readonly title: string;
  readonly body: string;
  /** Editorial rows only: the bundled photograph and its alt text. */
  readonly photo?: { readonly key: ImageKey; readonly alt: string };
  readonly action: { readonly label: string; readonly href: string };
}

export interface SeedRoutePage {
  readonly slug: 'spaces' | 'showroom' | 'account' | 'studio-plus';
  readonly title: string;
  readonly hero: { readonly impact: 'none' } | { readonly impact: 'low'; readonly heading: string; readonly body: string };
  readonly register: 'B4' | 'B5' | 'B6' | 'B7';
  readonly heading: string;
  readonly modules: readonly SeedModule[];
}

export const ROUTE_BENTO_PAGES: readonly SeedRoutePage[] = [
  {
    slug: 'spaces',
    title: 'Studio',
    hero: { impact: 'none' },
    register: 'B4',
    heading: 'Pick up where you left off',
    modules: [
      { moduleId: 'last-room', compactOrder: 1, size: '8x2', dominant: true, source: 'room-latest', title: 'The room you changed last', body: 'Your rooms show here once you save one.', action: { label: 'Open this room', href: '/spaces' } },
      {
        moduleId: 'new-room', compactOrder: 3,
        size: '4x1',
        source: 'editorial',
        title: 'Start another room',
        body: 'Enter its measurements, then place pieces to scale.',
        photo: { key: 'heroes/collection-dining-hero', alt: 'A dining room with the Terra table and travertine walls' },
        action: { label: 'Start a room', href: '/spaces/new' },
      },
      { moduleId: 'designer', compactOrder: 4, size: '4x1', source: 'consultation-booked', title: 'Your designer', body: 'Book a video consultation to go through a room with a designer.', action: { label: 'Book a designer', href: '/consultations' } },
      { moduleId: 'room-piece', compactOrder: 2, size: '4x1', source: 'room-latest-piece', title: 'In this room', body: 'The first piece you place in a room shows here.', action: { label: 'See the piece', href: '/shop' } },
      { moduleId: 'showroom-room', compactOrder: 5, size: '8x1', source: 'showroom-room', sourcePosition: 1, title: 'A finished room', body: 'Rooms our designers set show here once the showroom opens.', action: { label: 'Walk a finished room', href: '/showroom' } },
    ],
  },
  {
    slug: 'showroom',
    title: 'Showroom',
    hero: { impact: 'none' },
    register: 'B5',
    heading: 'Start with these rooms',
    modules: [
      { moduleId: 'lead-room', compactOrder: 1, size: '7x2', dominant: true, source: 'showroom-room', sourcePosition: 1, title: 'The first room', body: 'Published rooms show here in the order our designers set.', action: { label: 'Walk the room', href: '/showroom' } },
      { moduleId: 'lead-piece', compactOrder: 2, size: '5x1', source: 'showroom-piece', sourcePosition: 1, title: 'From that room', body: 'The first piece set in the room.', action: { label: 'See the piece', href: '/shop' } },
      { moduleId: 'second-room', compactOrder: 3, size: '5x1', source: 'showroom-room', sourcePosition: 2, title: 'The second room', body: 'A second room shows here once it is published.', action: { label: 'Walk the room', href: '/showroom' } },
      { moduleId: 'third-room', compactOrder: 5, size: '4x1', source: 'showroom-room', sourcePosition: 3, title: 'The third room', body: 'A third room shows here once it is published.', action: { label: 'Walk the room', href: '/showroom' } },
      {
        moduleId: 'consultation', compactOrder: 4,
        size: '8x1',
        source: 'consultation-open',
        title: 'Not near a showroom?',
        body: 'A designer can walk you through these rooms on a video call and price pieces in the materials you choose.',
        action: { label: 'Book a consultation', href: '/consultations' },
      },
    ],
  },
  {
    slug: 'account',
    title: 'Account',
    hero: { impact: 'none' },
    register: 'B6',
    heading: 'Your orders and bookings',
    modules: [
      { moduleId: 'current-order', compactOrder: 1, size: '8x2', dominant: true, source: 'order-current', title: 'Your latest order', body: 'Orders show here once you place one.', action: { label: 'See your orders', href: '/orders' } },
      { moduleId: 'consultation', compactOrder: 2, size: '4x1', source: 'consultation-booked', title: 'Consultations', body: 'You have no consultation booked.', action: { label: 'See your consultations', href: '/consultations' } },
      { moduleId: 'saved', compactOrder: 3, size: '4x1', source: 'saved', title: 'Saved pieces', body: 'Tap the heart on a piece to keep it here.', action: { label: 'See saved pieces', href: '/wishlist' } },
      { moduleId: 'rooms', compactOrder: 4, size: '6x1', source: 'rooms', title: 'Your rooms', body: 'Plan a room to scale and place pieces in it.', action: { label: 'Open your rooms', href: '/spaces' } },
      { moduleId: 'membership', compactOrder: 5, size: '6x1', source: 'membership', title: 'Studio+', body: 'Membership details show here once billing is set up for this app.', action: { label: 'Manage Studio+', href: '/account/membership' } },
    ],
  },
  {
    slug: 'studio-plus',
    title: 'Studio+',
    hero: { impact: 'low', heading: 'Studio+', body: 'Keep a plan for every room in your home, see it in morning or evening light, and download a room at print size.' },
    register: 'B7',
    heading: 'What Studio+ adds',
    modules: [
      {
        moduleId: 'room-editor', compactOrder: 1,
        size: '8x2',
        dominant: true,
        source: 'editorial',
        title: 'A plan for every room',
        body: 'A free account keeps one room. Studio+ keeps as many as you plan, each drawn to scale with the pieces you place.',
        photo: { key: 'products/arc-sofa-lifestyle', alt: 'The Arc Modular Sofa in a living room' },
        action: { label: 'Start a room', href: '/spaces/new' },
      },
      { moduleId: 'join', compactOrder: 2, size: '4x1', source: 'studio-plus-join', title: 'Join Studio+', body: 'The price shows here once your store answers.', action: { label: 'Join Studio+', href: '/account/membership/plans' } },
      {
        moduleId: 'lighting', compactOrder: 3,
        size: '4x1',
        source: 'editorial',
        title: 'Light it by the hour',
        body: 'Set the hour and see where daylight falls before you choose a finish.',
        photo: { key: 'swatches/travertine', alt: 'Travertine swatch' },
        action: { label: 'Light a room by the hour', href: '/products/arc-sofa/configure' },
      },
      {
        moduleId: 'export', compactOrder: 5,
        size: '4x1',
        source: 'editorial',
        title: 'Print a room',
        body: 'Download a room at 4800 px and 300 DPI, large enough for a tabloid or A3 print.',
        photo: { key: 'products/terra-dining-table-lifestyle', alt: 'The Terra Dining Table in a dining room' },
        action: { label: 'Open your rooms', href: '/spaces' },
      },
      { moduleId: 'step-in', compactOrder: 4, size: '8x1', source: 'showroom-premium', title: 'Step into a Studio+ room', body: 'Studio+ rooms in the showroom open in 3D for members.', action: { label: 'Step into a room', href: '/showroom' } },
    ],
  },
];

/** A seed page as the `pages` collection takes it, with each editorial photograph uploaded by `photo`. */
export async function routePageData(page: SeedRoutePage, photo: (key: ImageKey, alt: string) => Promise<Id>): Promise<Record<string, unknown>> {
  const modules = [];
  for (const { photo: picture, ...row } of page.modules) {
    modules.push({ ...row, dominant: row.dominant === true, ...(picture ? { image: await photo(picture.key, picture.alt) } : {}) });
  }
  return {
    title: page.title,
    slug: page.slug,
    surface: 'both',
    _status: 'published',
    hero: page.hero,
    layout: [{ blockType: 'bento', register: page.register, heading: page.heading, modules }],
  };
}
