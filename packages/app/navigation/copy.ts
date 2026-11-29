/**
 * Navigation chrome copy. W5 moves these strings into the `navigation`
 * Payload global; until then this file is the only place they live.
 */
export const navCopy = {
  menu: 'Open navigation menu',
  drawerTitle: 'Menu',
  /** Spoken after a destination's label when it carries a badge. */
  badge: (count: number) => `${count} new`,
} as const;
