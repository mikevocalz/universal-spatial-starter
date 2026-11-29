/**
 * Storefront home copy. W5 moves this object into the `shop-home` Payload global; until
 * then this file is the only place these strings live. Copy deck:
 * docs/design/COPY.md. Product names, prices, dimensions and materials are
 * catalog data, not copy. One module per screen, so a route's client bundle
 * carries only its own strings.
 */

export const homeCopy = {
  heroImageAlt: 'A limewashed living room in late-afternoon light, with the Arc Modular Sofa in ivory bouclé and a leather lounge chair',
  materialsHeading: 'Start with the material',
  materialsBody: 'Ten materials, photographed up close. Choose one and the pieces below narrow to the ones made in it.',
  leadHeading: 'Six pieces and the materials they come in',
  /** Grid heading once a material is chosen: "3 pieces in sage wool". */
  materialsShowing: (count: number, material: string) => `${count} ${count === 1 ? 'piece' : 'pieces'} in ${material.toLowerCase()}`,
  materialsClear: 'Show every piece',
  /** Read with the tile strip under a card: "Comes in ivory bouclé, oatmeal linen and sage wool". */
  cardMaterials: (names: readonly string[]) => {
    const lower = names.map((n) => n.toLowerCase());
    const list = lower.length < 2 ? lower.join('') : `${lower.slice(0, -1).join(', ')} and ${lower.at(-1)}`;
    return `Comes in ${list}`;
  },
  serviceHeading: 'Delivered to the room',
  serviceImageAlt: 'A long skylit showroom with pieces set on low travertine plinths',
  serviceBody: 'In New York, Los Angeles, the Bay Area and Chicago, two people carry it in, unwrap it and take the packing away. Choose a four-hour window at checkout.',
  offline: 'You’re offline. The photos already on this page still show, and the prices are the ones from when it opened.',
  /** B1, the home's editorial bento (STORE-CONTRACT.md §5). Facts come from the seed's design notes. */
  b1: {
    heading: 'The materials, in their rooms',
    room: {
      title: 'Soft Forms',
      body: 'Low sculpted sections in bouclé, linen, wool, felt or velvet, on a slim oak plinth.',
      alt: 'The Arc Modular Sofa in ivory bouclé in a limewashed room',
      action: 'See the Arc Modular Sofa',
    },
    material: {
      title: 'Ivory bouclé',
      body: 'One of five cloths for the Arc sofa and four for the Solace chair.',
      action: 'See the Solace Swivel Chair',
    },
    walnut: {
      title: 'Walnut Line',
      body: 'One continuous walnut band forms the arms and back.',
      alt: 'The Form Lounge Chair in cognac leather on its walnut band',
      action: 'See the Form Lounge Chair',
    },
    daybed: {
      title: 'Drift Daybed',
      body: 'A solid-walnut platform with a channel-tufted leather mattress and a round bolster.',
      alt: 'The Drift Daybed in cognac leather by a tall window',
      action: 'See the Drift Daybed',
    },
    dining: {
      title: 'Travertine Studio',
      body: 'A long oval of honed travertine on one fluted travertine pedestal.',
      alt: 'The Terra Dining Table in travertine under a brass pendant, with bouclé chairs',
      action: 'See the Terra Dining Table',
    },
  },
} as const;
