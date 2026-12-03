// Plainsawn, ATELIER's motif family: the grain of a board sawn from one seeded
// log, drawn as the lines where the board crosses each year's latewood.
// How it was made, the seeds and the parameters: docs/design/ui-pass/MOTIF.md.
//
// Each motif ships as a colour-free SVG master (`plainsawn-<name>.svg`,
// `currentColor` strokes, for inline drawing) and one PNG per colour scheme,
// painted with the `structure` role by tooling/build-motif.mjs. The PNGs are
// transparent, so the surface under them shows through.
/// <reference path="./png.d.ts" />
import type { ImageAsset } from '../images/types';

import emptyLight from './plainsawn-empty-light.png';
import emptyDark from './plainsawn-empty-dark.png';
import notFoundLight from './plainsawn-not-found-light.png';
import notFoundDark from './plainsawn-not-found-dark.png';
import dividerLight from './plainsawn-divider-light.png';
import dividerDark from './plainsawn-divider-dark.png';
import studioPlusLight from './plainsawn-studio-plus-light.png';
import studioPlusDark from './plainsawn-studio-plus-dark.png';
import signInLight from './plainsawn-sign-in-light.png';
import signInDark from './plainsawn-sign-in-dark.png';

/** Where each motif is meant to sit. */
export type MotifName = 'empty' | 'not-found' | 'divider' | 'studio-plus' | 'sign-in';

export interface MotifAsset {
  /** Painted for the light scheme. */
  readonly light: ImageAsset['src'];
  /** Painted for the dark scheme. */
  readonly dark: ImageAsset['src'];
  /** Size in CSS px; the PNGs are drawn at twice this. */
  readonly width: number;
  readonly height: number;
}

export const MOTIF = {
  empty: { light: emptyLight, dark: emptyDark, width: 640, height: 400 },
  'not-found': { light: notFoundLight, dark: notFoundDark, width: 1280, height: 720 },
  divider: { light: dividerLight, dark: dividerDark, width: 1440, height: 40 },
  'studio-plus': { light: studioPlusLight, dark: studioPlusDark, width: 800, height: 500 },
  'sign-in': { light: signInLight, dark: signInDark, width: 1440, height: 900 },
} as const satisfies Record<MotifName, MotifAsset>;

export const MOTIF_NAMES = Object.keys(MOTIF) as MotifName[];

export const motifImage = (name: MotifName): MotifAsset => MOTIF[name];
