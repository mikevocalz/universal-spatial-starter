// @acme/assets — typed exports for brand assets; no magic string paths in app code.
declare const require: (path: string) => number;

// ATELIER's family (OFL): Archivo at two pinned widths, cut from the google/fonts
// variable font (docs/SOURCE_PROVENANCE.md "Fonts"). Native embedding happens via
// the expo-font config plugin (apps/mobile/app.config.ts); web loads them with
// next/font localFont (apps/web/app/fonts.ts). Space Grotesk stays in fonts/ only
// because the Rive scenes embed it (packages/assets/rive-src).
export const fonts = {
  archivo: require('./fonts/Archivo-Variable.ttf') as number,
  archivoExpanded: require('./fonts/ArchivoExpanded-Variable.ttf') as number,
} as const;

// Tree-shaking probe: exported here, imported nowhere. See docs/perf/BUNDLE-BASELINE.md.
export { treeshakeProbeAssets } from './__treeshake-probe';
