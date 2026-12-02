/**
 * Shell copy: header, rail, tabs and drawer. W5 moves this object into the
 * `navigation` Payload global. Destination labels are not here; they come
 * from the navigation registry. Copy deck: docs/design/COPY.md, "Shell".
 */

export const navigationCopy = {
  brand: 'ATELIER',
  brandLink: 'ATELIER, go to Home',
  skipToContent: 'Skip to content',
  strapline: 'Furniture and interiors',
  footerLine: 'Sofas, chairs, tables and lamps, made to order in the cloth, leather or wood you choose.',
  footerMark: 'ATELIER Studio+',
  backToTop: 'Back to top',
  primaryNav: 'Primary',
  actionsNav: 'Store',
  openMenu: 'Open menu',
  hideMenu: 'Hide menu',
  closeMenu: 'Close menu',
  menuTitle: 'Menu',
  pinMenu: 'Keep menu open',
  unpinMenu: 'Unpin menu',
  bagEmpty: 'Shopping bag, empty',
  bagOne: 'Shopping bag, 1 piece',
  bagMany: (n: number) => `Shopping bag, ${n} pieces`,
} as const;
