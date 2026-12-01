/**
 * Copy for direction A, "Sample book" (docs/design/directions/a.md), on the
 * labs routes /labs/directions/a. One object per screen, like the store's own
 * copy modules; the strings move into the Payload globals with the rest when
 * the direction is picked. Names, prices, dimensions and cloths are catalog
 * data (Medusa, the seed), not copy.
 */

export const sampleBookShared = {
  wordmark: 'ATELIER',
  homeLabel: 'ATELIER home',
  scrollRegion: 'ATELIER sample book',
  bag: 'Bag',
  bagCount: (n: number) => (n === 1 ? 'Bag, 1 piece' : `Bag, ${n} pieces`),
  priceUnavailable: 'Price unavailable right now',
  fromPrefix: 'From',
  pieces: (n: number) => (n === 1 ? '1 piece' : `${n} pieces`),
  madeUpIn: (n: number) => (n === 1 ? 'Made up in 1 piece' : `Made up in ${n} pieces`),
  family: { Upholstery: 'Upholstery', Leather: 'Leather', Wood: 'Wood', Stone: 'Stone' },
  clothOf: (page: number, total: number) => `${String(page).padStart(2, '0')} of ${total}`,
  photographedIn: (cloth: string) => `Photographed in ${cloth.toLowerCase()}`,
  footer: 'Made to order. Two-person delivery to the room in New York, Los Angeles, the Bay Area and Chicago.',
} as const;

export const sampleBookHome = {
  title: 'Sample book',
  heading: 'Ten cloths, woods and stones. Choose one and see the piece we made in it.',
  railLabel: 'Choose a cloth',
  coverAction: (piece: string) => `See the ${piece}`,
  bookHeading: 'The book, page by page',
  bookBody: 'Each page is one material at close range, beside a piece photographed in it. Scroll, and the plate turns with you.',
  bookAction: (piece: string) => `See the ${piece}`,
  bentoHeading: 'From the collections',
  indexHeading: 'Six pieces to start with',
  indexBody: 'Every piece is made to order in the cloth, wood or stone you pick.',
  collectionLink: (name: string) => `The ${name} collection`,
  serviceHeading: 'Delivered to the room',
  serviceBody: 'Two people carry it in, unwrap it and take the packing away. Choose a four-hour window at checkout.',
  serviceImageAlt: 'A long skylit showroom with pieces set on low travertine plinths',
  b1: {
    room: { title: 'Soft Forms', body: 'Low sculpted sections in bouclé, linen, wool, felt or velvet, on a slim oak plinth.', alt: 'The Arc Modular Sofa in ivory bouclé in a limewashed room', action: 'Open the Soft Forms collection' },
    cloth: { title: 'Sage wool', body: 'The one green cloth in the book. Made up as the Cove Loveseat.', action: 'See the Cove Loveseat' },
    daybed: { title: 'Drift Daybed', body: 'A solid-walnut platform with a channel-tufted leather mattress.', alt: 'The Drift Daybed in cognac leather by a tall window', action: 'See the Drift Daybed' },
    walnut: { title: 'Walnut', body: 'Oiled solid walnut for frames, bands and platforms.', action: 'Open the Walnut Line collection' },
    stone: { title: 'Travertine Studio', body: 'A long oval of honed travertine on one fluted pedestal.', alt: 'The Terra Dining Table in travertine under a brass pendant', action: 'See the Terra Dining Table' },
  },
} as const;

export const sampleBookProduct = {
  clothHeading: 'Cloth',
  clothShown: (cloth: string) => `${cloth}, at close range`,
  photoNote: (photographed: string) => `The piece is photographed in ${photographed.toLowerCase()}. Your choice changes the order, not the photograph.`,
  madeUpElsewhere: (piece: string, cloth: string) => `See ${cloth.toLowerCase()} made up on the ${piece}`,
  specsHeading: 'Specification',
  dimensions: 'Dimensions',
  collection: 'Collection',
  delivery: 'Delivery',
  deliveryBody: 'Made to order. Two-person delivery to the room in New York, Los Angeles, the Bay Area and Chicago; parcel or freight elsewhere in the contiguous US.',
  roomAlt: (piece: string) => `The ${piece} in a room`,
  packshotAlt: (piece: string) => `The ${piece} on a plain backdrop`,
  buyBar: 'Price and add to bag',
} as const;

export const sampleBookCollection = {
  pieceCount: (n: number) => (n === 1 ? '1 piece' : `${n} pieces`),
  bentoHeading: (name: string) => `${name}, in brief`,
  materialCount: (n: number) => (n === 1 ? '1 material' : `${n} materials`),
  catalogueHeading: 'Every piece',
  filterLabel: 'Show pieces made in',
  filterAll: 'Every cloth',
  showing: (n: number, cloth: string) => `${n === 1 ? '1 piece' : `${n} pieces`} in ${cloth.toLowerCase()}`,
  notFound: 'This collection is not in the book.',
  /** B2 dominant module, the designer note: facts from the seed's design notes. */
  notes: {
    'soft-forms': {
      note: 'Soft Forms is the upholstered half of the catalogue: low, rounded pieces built on oak plinths and brass or oak legs, each covered in one of five cloths. The Arc sofa sets the line, three sections in a gentle curve.',
      roomAlt: 'The Arc Modular Sofa in ivory bouclé in a limewashed room',
    },
    'walnut-line': {
      note: 'Walnut Line is solid walnut doing the structural work: one continuous band for the arms and back of a lounge chair, a platform for a daybed, frames for cabinets and beds.',
      roomAlt: 'The Form Lounge Chair in cognac leather in a sunlit room',
    },
    'travertine-studio': {
      note: 'Travertine Studio cuts honed stone into tables and plinths: a long oval on one fluted pedestal, a coffee table, a console and a side table.',
      roomAlt: 'The Terra Dining Table in travertine under a brass pendant',
    },
  },
  modules: {
    cloth: (cloth: string) => ({ title: cloth, action: `See ${cloth.toLowerCase()} pieces` }),
    room: (piece: string) => ({ title: piece, action: `See the ${piece}` }),
    packshot: (piece: string) => ({ title: piece, action: `See the ${piece}` }),
  },
} as const;
