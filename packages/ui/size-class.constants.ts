export type SizeClass = 'compact' | 'regular';

/**
 * Size class keys off window width, never device type: a detail pane at
 * 500pt or an OS split-screen half renders like a phone.
 */
export const REGULAR_MIN_WIDTH = 768;
