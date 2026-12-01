/**
 * Seed copy for the six collection landings: the Payload page
 * `collection-<handle>` that packages/payload/src/seed/content.ts creates for
 * each. Merchants edit the published pages; this file is only where a fresh
 * store's words come from. Facts come from the asset pack's design notes
 * (packages/assets/seed/products.json); the collection names are Medusa's.
 */

export const collectionSeedCopy = {
  'soft-forms': {
    title: 'Soft Forms',
    note: 'Low, rounded upholstered pieces, built to order in the cloth you choose: bouclé, linen, wool, felt or velvet, and leather for the Atlas task chair.',
    heroAlt: 'The Arc Modular Sofa in ivory bouclé in a limewashed room',
  },
  'walnut-line': {
    title: 'Walnut Line',
    note: 'Solid walnut in long continuous lines, from the band that forms the Form Lounge Chair’s arms and back to the low platform under the Drift Daybed.',
    heroAlt: 'The Drift Daybed in cognac leather by a tall window',
  },
  'travertine-studio': {
    title: 'Travertine Studio',
    note: 'Honed travertine all the way through: the Terra table’s oval top stands on a fluted travertine pedestal, and the Quarry side table is one carved cylinder.',
    heroAlt: 'The Terra Dining Table, an oval of honed travertine on a fluted pedestal, with bouclé chairs',
  },
  'brass-lighting': {
    title: 'Brass Lighting',
    note: 'Brushed brass with travertine, walnut, opal glass and ceramic: floor, table, wall, pendant and portable lights.',
    heroAlt: 'The Halo Floor Lamp in brushed brass beside an ivory bouclé armchair at dusk',
  },
  'dining-collection': {
    title: 'Dining Collection',
    note: 'Oak and walnut tables, chairs, benches and stools for a long dinner, with bouclé and cognac leather where you sit.',
    heroAlt: 'A long dining room with bouclé chairs on oak legs under a brass pendant, in late-afternoon light',
  },
  terrace: {
    title: 'Terrace',
    note: 'Teak, rope and travertine for outside: a sofa, chairs, a dining table, a sun lounger and a fire table.',
  },
  /** B2 on Soft Forms: the collection hero as the dominant module (STORE-CONTRACT.md §5). */
  softFormsB2: {
    heading: 'Inside Soft Forms',
    room: { title: 'The Arc Modular Sofa', body: 'Three low sculpted sections in a gentle arc, on a slim recessed oak plinth.', action: 'See the Arc Modular Sofa' },
    swivel: { title: 'Solace Swivel Chair', body: 'A rounded barrel chair on a low brushed-brass plinth.', alt: 'The Solace Swivel Chair in a sunlit corner', action: 'See the Solace Swivel Chair' },
    packshot: { title: 'Arc Modular Sofa', body: 'Five cloths to choose from on the product page.', alt: 'The Arc Modular Sofa on a warm off-white backdrop', action: 'Choose the cloth' },
    cloth: { title: 'Ivory bouclé', body: 'Ten of the eleven Soft Forms pieces come in it.', alt: 'Ivory bouclé, close up', action: 'See the cloths on the Arc sofa' },
  },
} as const;

export type SeededCollection = Exclude<keyof typeof collectionSeedCopy, 'softFormsB2'>;
