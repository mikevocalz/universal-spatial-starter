import localFont from 'next/font/local';

// ATELIER's faces (R13, Sample book): Anybody (OFL 1.1) at two pinned widths
// cut from the google/fonts variable font by tooling/cut-anybody.py, Anybody
// Expanded for display and Anybody for everything else, plus IBM Plex Mono
// (OFL 1.1) for the specification line. One font source, two loaders:
// expo-font on native, next/font here.
//
// preload: false on both. A preload puts 70 KiB of fonts at High priority ahead
// of the LCP photograph on every route; without it the browser asks for a face
// when the stylesheet first lays out text in it, and the size-adjusted fallback
// (next/font's adjustFontFallback) holds the layout until it swaps
// (docs/evidence/W1/PERF.md, "Gate re-measure").
export const display = localFont({
  src: [{ path: '../../../packages/assets/fonts/AnybodyExpanded-Variable.woff2', style: 'normal' }],
  variable: '--font-display',
  weight: '100 900',
  display: 'swap',
  preload: false,
});

export const sans = localFont({
  src: [{ path: '../../../packages/assets/fonts/Anybody-Variable.woff2', style: 'normal' }],
  variable: '--font-sans',
  weight: '100 900',
  display: 'swap',
  preload: false,
});

export const mono = localFont({
  src: [
    { path: '../../../packages/assets/fonts/IBMPlexMono-Regular.woff2', weight: '400', style: 'normal' },
    { path: '../../../packages/assets/fonts/IBMPlexMono-Medium.woff2', weight: '500', style: 'normal' },
  ],
  variable: '--font-mono',
  display: 'swap',
  preload: false,
});
