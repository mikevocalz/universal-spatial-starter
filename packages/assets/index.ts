// @acme/assets — typed exports for brand assets; no magic string paths in app code.
declare const require: (path: string) => number;

// ATELIER's faces (OFL): Anybody at two pinned widths, cut from the google/fonts
// variable font, and IBM Plex Mono for the specification line
// (docs/SOURCE_PROVENANCE.md "Fonts", tooling/cut-anybody.py). Native embedding happens via
// the expo-font config plugin (apps/mobile/app.config.ts); web loads them with
// next/font localFont (apps/web/app/fonts.ts). Space Grotesk stays in fonts/ only
// because the Rive scenes embed it (packages/assets/rive-src).
export const fonts = {
  anybody: require('./fonts/Anybody-Variable.ttf') as number,
  anybodyExpanded: require('./fonts/AnybodyExpanded-Variable.ttf') as number,
  plexMono: require('./fonts/IBMPlexMono-Regular.ttf') as number,
  plexMonoMedium: require('./fonts/IBMPlexMono-Medium.ttf') as number,
} as const;

// Tree-shaking probe: exported here, imported nowhere. See docs/perf/BUNDLE-BASELINE.md.
export { treeshakeProbeAssets } from './__treeshake-probe';
